import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AGREEMENT_TEXT,
  AGREEMENT_VERSION,
  EventType,
  SessionDto,
  SKEW_ALERT_MS,
  TimeEventDto,
  folioFromId,
  isAppRole,
  isEventType,
  isJourneyType,
  nextState,
  stateFromEvents,
  stateFromLast,
  zonedDay,
} from "@kronos/domain";
import {
  GENESIS_HASH,
  agreementContentHash,
  eventHash,
  verifyEventChain,
} from "@kronos/domain/hash";
import { PoolClient } from "pg";
import { DatabaseService } from "../database/database.service";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type EventRow = {
  id: string;
  relation_id: string;
  event_type: EventType;
  device_time_iso: string;
  server_time_iso: string;
  skew_ms: number;
  hash: string;
  prev_hash: string;
  method: string;
};

type RelationContext = {
  relation_id: string;
  company_id: string;
  journey_type: string;
  break_is_effective_time: boolean;
  role: string;
  breaks_enabled: boolean;
  person_id: string;
  full_name: string;
  employee_code: string;
  legal_name: string;
  workplace_id: string;
  workplace_name: string;
  time_zone: string;
};

@Injectable()
export class EventsService {
  constructor(private readonly db: DatabaseService) {}

  async create(input: {
    relationId: string;
    id: string;
    type: string;
    deviceTime: string;
    deviceLabel?: string;
  }): Promise<TimeEventDto> {
    if (!UUID.test(input.id)) {
      throw new BadRequestException("El identificador del checado no es válido.");
    }
    const eventType = input.type;
    if (!isEventType(eventType)) {
      throw new BadRequestException("El tipo de checado no es válido.");
    }
    const deviceDate = new Date(input.deviceTime);
    if (Number.isNaN(deviceDate.getTime())) {
      throw new BadRequestException("La hora del dispositivo no es válida.");
    }
    const year = deviceDate.getUTCFullYear();
    if (year < 2000 || year > 2100) {
      throw new BadRequestException("La hora del dispositivo está fuera de rango.");
    }

    const context = await this.context(input.relationId);
    if (
      !context.breaks_enabled &&
      (eventType === "descanso_inicio" || eventType === "descanso_fin")
    ) {
      throw new BadRequestException("Esta empresa no registra descansos.");
    }

    const deviceTimeIso = deviceDate.toISOString();
    const serverDate = new Date();
    const serverTimeIso = serverDate.toISOString();
    const skewMs = serverDate.getTime() - deviceDate.getTime();

    return this.db.withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        input.relationId,
      ]);

      const existing = await client.query<EventRow>(
        `SELECT id, relation_id, event_type, device_time_iso, server_time_iso,
                skew_ms, hash, prev_hash, method
         FROM time_events WHERE id = $1`,
        [input.id],
      );
      const prior = existing.rows[0];
      if (prior) {
        if (prior.relation_id !== input.relationId || prior.event_type !== eventType) {
          throw new ConflictException("Ese folio ya existe con otros datos.");
        }
        return this.toDto(prior);
      }

      const last = await client.query<{ hash: string; event_type: EventType }>(
        `SELECT hash, event_type
         FROM time_events
         WHERE relation_id = $1
         ORDER BY chain_seq DESC
         LIMIT 1`,
        [input.relationId],
      );
      const previous = last.rows[0];
      const state = stateFromLast(previous?.event_type ?? null);
      if (!nextState(state, eventType)) {
        throw new ConflictException(this.transitionMessage(state, eventType));
      }

      const prevHash = previous?.hash ?? GENESIS_HASH;
      const hash = eventHash({
        relationId: input.relationId,
        type: eventType,
        deviceTimeIso,
        serverTimeIso,
        eventId: input.id,
        prevHash,
      });

      const inserted = await client.query<EventRow>(
        `INSERT INTO time_events (
           id, relation_id, event_type, device_time, server_time,
           device_time_iso, server_time_iso, skew_ms, method, prev_hash, hash, device_label
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, 'app', $9, $10, $11
         )
         RETURNING id, relation_id, event_type, device_time_iso, server_time_iso,
                   skew_ms, hash, prev_hash, method`,
        [
          input.id,
          input.relationId,
          eventType,
          deviceTimeIso,
          serverTimeIso,
          deviceTimeIso,
          serverTimeIso,
          skewMs,
          prevHash,
          hash,
          input.deviceLabel?.slice(0, 200) ?? null,
        ],
      );

      await this.auditWith(client, {
        companyId: context.company_id,
        relationId: input.relationId,
        action: "checado",
        objectType: "time_event",
        objectId: input.id,
        deviceLabel: input.deviceLabel,
      });

      const row = inserted.rows[0];
      if (!row) throw new Error("El checado no regresó fila.");
      return this.toDto(row);
    });
  }

  async session(relationId: string): Promise<SessionDto> {
    const context = await this.context(relationId);
    const events = await this.db.query<EventRow>(
      `SELECT id, relation_id, event_type, device_time_iso, server_time_iso,
              skew_ms, hash, prev_hash, method
       FROM time_events
       WHERE relation_id = $1
       ORDER BY chain_seq ASC`,
      [relationId],
    );
    const agreement = await this.db.query<{ version: string }>(
      `SELECT version
       FROM registration_agreements
       WHERE relation_id = $1
       ORDER BY accepted_at DESC
       LIMIT 1`,
      [relationId],
    );

    const rows = events.rows;
    const chainIntact = this.chainIntact(relationId, rows);
    let state = stateFromLast(rows.at(-1)?.event_type ?? null);
    if (chainIntact) {
      try {
        state = stateFromEvents(rows.map((row) => row.event_type));
      } catch {
        state = stateFromLast(rows.at(-1)?.event_type ?? null);
      }
    }

    const today = zonedDay(new Date().toISOString(), context.time_zone);
    const todayEvents = rows
      .filter((row) => zonedDay(row.server_time_iso, context.time_zone) === today)
      .map((row) => this.toDto(row));

    const activeRows: EventRow[] = [];
    for (const row of rows) {
      if (row.event_type === "entrada" && stateFromLast(activeRows.at(-1)?.event_type ?? null) === "fuera") {
        activeRows.length = 0;
      }
      activeRows.push(row);
      if (row.event_type === "salida") activeRows.length = 0;
    }

    if (!isJourneyType(context.journey_type)) {
      throw new Error("Tipo de jornada desconocido.");
    }
    if (!isAppRole(context.role)) {
      throw new Error("Rol desconocido.");
    }

    return {
      person: {
        id: context.person_id,
        fullName: context.full_name,
        employeeCode: context.employee_code,
      },
      company: {
        legalName: context.legal_name,
        breaksEnabled: context.breaks_enabled,
      },
      workplace: {
        id: context.workplace_id,
        name: context.workplace_name,
        timeZone: context.time_zone,
      },
      relation: {
        id: context.relation_id,
        journeyType: context.journey_type,
        breakIsEffectiveTime: context.break_is_effective_time,
        agreementAccepted: agreement.rows[0]?.version === AGREEMENT_VERSION,
        role: context.role,
      },
      state,
      chainIntact,
      todayEvents,
      activeShiftEvents: state === "fuera" ? [] : activeRows.map((row) => this.toDto(row)),
    };
  }

  async acceptAgreement(relationId: string, deviceLabel?: string) {
    const context = await this.context(relationId);
    const current = await this.db.query<{ version: string }>(
      `SELECT version FROM registration_agreements
       WHERE relation_id = $1
       ORDER BY accepted_at DESC
       LIMIT 1`,
      [relationId],
    );
    if (current.rows[0]?.version === AGREEMENT_VERSION) {
      return { accepted: true, version: AGREEMENT_VERSION };
    }
    await this.db.query(
      `INSERT INTO registration_agreements (
         id, relation_id, version, content_hash, method, device_label
       ) VALUES ($1, $2, $3, $4, 'aceptacion_simple', $5)`,
      [
        crypto.randomUUID(),
        relationId,
        AGREEMENT_VERSION,
        agreementContentHash(AGREEMENT_VERSION, AGREEMENT_TEXT),
        deviceLabel?.slice(0, 200) ?? null,
      ],
    );
    await this.audit({
      companyId: context.company_id,
      relationId,
      action: "acepta_acuerdo",
      objectType: "registration_agreement",
      objectId: AGREEMENT_VERSION,
      deviceLabel,
    });
    return { accepted: true, version: AGREEMENT_VERSION };
  }

  async audit(entry: {
    companyId: string;
    relationId: string;
    action: string;
    objectType: string;
    objectId: string;
    deviceLabel?: string;
  }) {
    await this.db.query(
      `INSERT INTO audit_log (
         id, company_id, actor_relation_id, action, object_type, object_id, device_label
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        crypto.randomUUID(),
        entry.companyId,
        entry.relationId,
        entry.action,
        entry.objectType,
        entry.objectId,
        entry.deviceLabel?.slice(0, 200) ?? null,
      ],
    );
  }

  private async auditWith(
    client: PoolClient,
    entry: {
      companyId: string;
      relationId: string;
      action: string;
      objectType: string;
      objectId: string;
      deviceLabel?: string;
    },
  ) {
    await client.query(
      `INSERT INTO audit_log (
         id, company_id, actor_relation_id, action, object_type, object_id, device_label
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        crypto.randomUUID(),
        entry.companyId,
        entry.relationId,
        entry.action,
        entry.objectType,
        entry.objectId,
        entry.deviceLabel?.slice(0, 200) ?? null,
      ],
    );
  }

  private async context(relationId: string): Promise<RelationContext> {
    const result = await this.db.query<RelationContext>(
      `SELECT r.id AS relation_id, r.company_id, r.journey_type, r.break_is_effective_time, r.role,
              c.breaks_enabled, c.legal_name,
              p.id AS person_id, p.full_name, p.employee_code,
              w.id AS workplace_id, w.name AS workplace_name, w.time_zone
       FROM employment_relations r
       JOIN people p ON p.id = r.person_id
       JOIN companies c ON c.id = r.company_id
       JOIN workplaces w ON w.id = r.workplace_id
       WHERE r.id = $1 AND r.status = 'activa'`,
      [relationId],
    );
    const row = result.rows[0];
    if (!row) throw new NotFoundException("No hay una relación laboral activa.");
    return row;
  }

  private chainIntact(relationId: string, rows: EventRow[]): boolean {
    const check = verifyEventChain(
      relationId,
      rows.map((row) => ({
        relationId,
        type: row.event_type,
        deviceTimeIso: row.device_time_iso,
        serverTimeIso: row.server_time_iso,
        eventId: row.id,
        prevHash: row.prev_hash,
        hash: row.hash,
      })),
    );
    if (!check.intact) return false;
    try {
      stateFromEvents(rows.map((row) => row.event_type));
    } catch {
      return false;
    }
    return true;
  }

  private toDto(row: EventRow): TimeEventDto {
    return {
      id: row.id,
      folio: folioFromId(row.id),
      type: row.event_type,
      deviceTime: row.device_time_iso,
      serverTime: row.server_time_iso,
      skewMs: row.skew_ms,
      hash: row.hash,
      hashShort: row.hash.slice(0, 8),
      method: row.method,
      clockSkewAlert: Math.abs(row.skew_ms) > SKEW_ALERT_MS,
    };
  }

  private transitionMessage(state: string, type: EventType): string {
    if (type === "entrada") return "Ya hay una jornada abierta. Registra la salida antes.";
    if (type === "salida") return "No hay una jornada abierta para cerrar.";
    if (type === "descanso_inicio") return "El descanso solo puede iniciar durante la jornada.";
    return "No hay un descanso abierto.";
  }
}
