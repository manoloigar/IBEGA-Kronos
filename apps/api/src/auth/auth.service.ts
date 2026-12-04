import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { compare } from "bcryptjs";
import { DatabaseService } from "../database/database.service";
import { EventsService } from "../events/events.service";

type Failure = { count: number; resetAt: number };

@Injectable()
export class AuthService {
  private readonly failures = new Map<string, Failure>();

  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
    private readonly events: EventsService,
  ) {}

  async login(employeeCode: string, pin: string, deviceLabel?: string) {
    const code = employeeCode.trim();
    if (!code || !/^\d{4,8}$/.test(pin)) {
      throw new BadRequestException("Indica el código y un PIN de 4 a 8 dígitos.");
    }
    this.assertNotLocked(code);

    const found = await this.db.query<{
      person_id: string;
      company_id: string;
      relation_id: string;
      pin_hash: string;
    }>(
      `SELECT p.id AS person_id, p.company_id, p.pin_hash, r.id AS relation_id
       FROM people p
       JOIN employment_relations r
         ON r.person_id = p.id AND r.status = 'activa'
       WHERE upper(p.employee_code) = upper($1)`,
      [code],
    );

    const person = found.rows[0];
    const pinOk = person ? await compare(pin, person.pin_hash) : false;
    if (!person || !pinOk || found.rows.length !== 1) {
      this.recordFailure(code);
      throw new UnauthorizedException("Código o PIN incorrectos.");
    }
    this.failures.delete(code.toUpperCase());

    await this.events.audit({
      companyId: person.company_id,
      relationId: person.relation_id,
      action: "login",
      objectType: "session",
      objectId: person.relation_id,
      deviceLabel,
    });

    const token = await this.jwt.signAsync({
      sub: person.relation_id,
      personId: person.person_id,
      companyId: person.company_id,
    });
    return { token, expiresInHours: 12 };
  }

  session(relationId: string) {
    return this.events.session(relationId);
  }

  private assertNotLocked(code: string) {
    const entry = this.failures.get(code.toUpperCase());
    if (entry && entry.resetAt > Date.now() && entry.count >= 8) {
      throw new HttpException(
        "Demasiados intentos. Espera unos minutos.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private recordFailure(code: string) {
    const key = code.toUpperCase();
    const now = Date.now();
    const current = this.failures.get(key);
    if (!current || current.resetAt < now) {
      this.failures.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
      return;
    }
    current.count += 1;
  }
}
