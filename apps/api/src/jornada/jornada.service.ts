import { Injectable } from "@nestjs/common";
import {
  DayBreakdownDto,
  EventType,
  JornadaResumenDto,
  JourneyType,
  addDays,
  isJourneyType,
  mondayOfWeek,
  ordinaryHoursFor,
  summarizeCivilDay,
  summarizeWeek,
  zonedDay,
} from "@kronos/domain";
import { DatabaseService } from "../database/database.service";
import { RulesService } from "../rules/rules.service";

type EventRow = {
  event_type: EventType;
  server_time_iso: string;
};

type ContextRow = {
  company_id: string;
  journey_type: string;
  break_is_effective_time: boolean;
  time_zone: string;
};

@Injectable()
export class JornadaService {
  constructor(
    private readonly db: DatabaseService,
    private readonly rules: RulesService,
  ) {}

  async resumen(relationId: string): Promise<JornadaResumenDto> {
    const context = await this.context(relationId);
    if (!isJourneyType(context.journey_type)) {
      throw new Error("Tipo de jornada desconocido.");
    }
    const journey = context.journey_type;
    const today = zonedDay(new Date().toISOString(), context.time_zone);
    const weekStart = mondayOfWeek(today);
    const weekEnd = addDays(weekStart, 6);
    const current = await this.rules.current(context.company_id, today);
    const events = await this.db.query<EventRow>(
      `SELECT event_type, server_time_iso
       FROM time_events
       WHERE relation_id = $1
       ORDER BY chain_seq ASC`,
      [relationId],
    );

    const days: DayBreakdownDto[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(weekStart, offset);
      days.push(
        this.dayBreakdown(
          date,
          events.rows,
          context.time_zone,
          journey,
          context.break_is_effective_time,
          ordinaryHoursFor(journey, current.payload) * 60 * 60 * 1000,
        ),
      );
    }

    const week = summarizeWeek(
      days.map((day) => ({
        date: day.date,
        workMs: day.workMs,
        journey,
      })),
      current.payload,
    );
    const todayBreakdown =
      days.find((day) => day.date === today) ??
      this.dayBreakdown(
        today,
        events.rows,
        context.time_zone,
        journey,
        context.break_is_effective_time,
        ordinaryHoursFor(journey, current.payload) * 60 * 60 * 1000,
      );

    return {
      timeZone: context.time_zone,
      journeyType: journey,
      rules: {
        version: current.version,
        vigenteDesde: current.vigenteDesde,
        origen: current.origen,
        topeSemanalHoras: current.payload.topeSemanalHoras,
        extraSemanalHoras: current.payload.extraSemanalHoras,
        jornadaOrdinariaHoras: ordinaryHoursFor(journey, current.payload),
      },
      today: todayBreakdown,
      week: {
        from: weekStart,
        to: weekEnd,
        workMs: week.workMs,
        ordinaryMs: week.ordinaryMs,
        extraMs: week.extraMs,
        weeklyOrdinaryCapMs: week.weeklyOrdinaryCapMs,
        weeklyExtraCapMs: week.weeklyExtraCapMs,
        nearWeeklyCap: week.nearWeeklyCap,
        overWeeklyOrdinary: week.overWeeklyOrdinary,
        overWeeklyExtra: week.overWeeklyExtra,
        days,
      },
    };
  }

  private dayBreakdown(
    date: string,
    events: EventRow[],
    timeZone: string,
    journey: JourneyType,
    breakIsEffectiveTime: boolean,
    ordinaryCap: number,
  ): DayBreakdownDto {
    const summary = summarizeCivilDay(
      events.map((event) => ({
        type: event.event_type,
        at: new Date(event.server_time_iso).getTime(),
      })),
      date,
      timeZone,
      journey,
      breakIsEffectiveTime,
      Date.now(),
      ordinaryCap,
    );
    return {
      date,
      entrada: summary.entradaAt ? new Date(summary.entradaAt).toISOString() : null,
      salida: summary.salidaAt ? new Date(summary.salidaAt).toISOString() : null,
      descansoMs: summary.descansoMs,
      workMs: summary.workMs,
      ordinaryMs: summary.ordinaryMs,
      extraMs: summary.extraMs,
      open: summary.open,
    };
  }

  private async context(relationId: string): Promise<ContextRow> {
    const result = await this.db.query<ContextRow>(
      `SELECT r.company_id, r.journey_type, r.break_is_effective_time, w.time_zone
       FROM employment_relations r
       JOIN workplaces w ON w.id = r.workplace_id
       WHERE r.id = $1 AND r.status = 'activa'`,
      [relationId],
    );
    const row = result.rows[0];
    if (!row) throw new Error("No hay una relación laboral activa.");
    return row;
  }
}
