import { BadRequestException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  LftRuleDto,
  LftRulePayload,
  defaultLegalVersions,
  rulesInForce,
} from "@kronos/domain";
import { DatabaseService } from "../database/database.service";

type RuleRow = {
  id: string;
  version: number;
  vigente_desde: string | Date;
  origen: string;
  payload: LftRulePayload;
  published_at: Date;
};

function asDate(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function isPayload(value: unknown): value is LftRulePayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Record<string, unknown>;
  return (
    typeof payload.topeSemanalHoras === "number" &&
    typeof payload.extraSemanalHoras === "number" &&
    typeof payload.jornadaDiurnaHoras === "number" &&
    typeof payload.jornadaNocturnaHoras === "number" &&
    typeof payload.jornadaMixtaHoras === "number"
  );
}

@Injectable()
export class RulesService implements OnModuleInit {
  constructor(private readonly db: DatabaseService) {}

  async onModuleInit() {
    await this.ensureLegalDefaults();
  }

  async ensureLegalDefaults() {
    const existing = await this.db.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM lft_rule_versions WHERE company_id IS NULL",
    );
    if (Number(existing.rows[0]?.count ?? 0) > 0) return;
    for (const item of defaultLegalVersions()) {
      await this.db.query(
        `INSERT INTO lft_rule_versions (
           id, company_id, version, vigente_desde, origen, payload
         ) VALUES ($1, NULL, $2, $3, $4, $5::jsonb)`,
        [
          crypto.randomUUID(),
          item.version,
          item.vigenteDesde,
          item.origen,
          JSON.stringify(item.payload),
        ],
      );
    }
  }

  async list(companyId: string): Promise<LftRuleDto[]> {
    const result = await this.db.query<RuleRow>(
      `SELECT id, version, vigente_desde, origen, payload, published_at
       FROM lft_rule_versions
       WHERE company_id IS NULL OR company_id = $1
       ORDER BY vigente_desde ASC, version ASC`,
      [companyId],
    );
    return result.rows.map((row) => this.toDto(row));
  }

  async current(companyId: string, isoDate: string): Promise<LftRuleDto> {
    const versions = await this.list(companyId);
    const match = rulesInForce(
      versions.map((item) => ({
        id: item.id,
        version: item.version,
        vigenteDesde: item.vigenteDesde,
        origen: item.origen,
        payload: item.payload,
        publishedAt: item.publishedAt,
      })),
      isoDate,
    );
    const found = versions.find((item) => item.id === match?.id);
    if (!found) {
      throw new BadRequestException("No hay reglas LFT vigentes para esa fecha.");
    }
    return found;
  }

  async publish(
    companyId: string,
    relationId: string,
    input: { vigenteDesde?: string; origen?: string; payload?: unknown },
  ): Promise<LftRuleDto> {
    const vigenteDesde = input.vigenteDesde ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(vigenteDesde)) {
      throw new BadRequestException("La fecha de vigencia debe ser AAAA-MM-DD.");
    }
    if (!isPayload(input.payload)) {
      throw new BadRequestException("El contenido de la regla no es válido.");
    }
    const origen = (input.origen ?? "").trim();
    if (!origen) {
      throw new BadRequestException("Indica el origen de la versión.");
    }
    const latest = await this.db.query<{ version: number }>(
      `SELECT version FROM lft_rule_versions
       WHERE company_id IS NULL OR company_id = $1
       ORDER BY version DESC
       LIMIT 1`,
      [companyId],
    );
    const version = (latest.rows[0]?.version ?? 0) + 1;
    const id = crypto.randomUUID();
    const inserted = await this.db.query<RuleRow>(
      `INSERT INTO lft_rule_versions (
         id, company_id, version, vigente_desde, origen, payload, published_by
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING id, version, vigente_desde, origen, payload, published_at`,
      [
        id,
        companyId,
        version,
        vigenteDesde,
        origen,
        JSON.stringify(input.payload),
        relationId,
      ],
    );
    const row = inserted.rows[0];
    if (!row) throw new Error("La versión de reglas no regresó fila.");
    await this.db.query(
      `INSERT INTO audit_log (
         id, company_id, actor_relation_id, action, object_type, object_id
       ) VALUES ($1, $2, $3, 'publica_regla', 'lft_rule_version', $4)`,
      [crypto.randomUUID(), companyId, relationId, id],
    );
    return this.toDto(row);
  }

  private toDto(row: RuleRow): LftRuleDto {
    return {
      id: row.id,
      version: row.version,
      vigenteDesde: asDate(row.vigente_desde),
      origen: row.origen,
      publishedAt: new Date(row.published_at).toISOString(),
      payload: row.payload,
    };
  }
}
