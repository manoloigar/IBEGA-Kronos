export const EVENT_TYPES = [
  "entrada",
  "salida",
  "descanso_inicio",
  "descanso_fin",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export type WorkState = "fuera" | "en_jornada" | "en_descanso";

export type JourneyType = "diurna" | "nocturna" | "mixta";

export const DAILY_ORDINARY_MS: Record<JourneyType, number> = {
  diurna: 8 * 60 * 60 * 1000,
  nocturna: 7 * 60 * 60 * 1000,
  mixta: 7.5 * 60 * 60 * 1000,
};

export const SKEW_ALERT_MS = 2 * 60 * 1000;

export const AGREEMENT_VERSION = "2026-12-03";

export const AGREEMENT_TEXT = `Acuerdo de registro electrónico de jornada
Versión 2026-12-03

La empresa registra de forma electrónica la hora real de inicio y fin de tu jornada, y los descansos cuando se usan. El registro no se edita: si hay un error, se agrega una corrección con la firma tuya y de tu supervisor.

La hora de referencia es la del servidor. También se guarda la hora de tu dispositivo. No usamos biometría ni geolocalización.

Pueden consultar tus registros: tú, tu supervisor, el personal de recursos humanos de tu empresa y, si lo pide, la autoridad del trabajo. Se conservan durante la relación laboral y un año después.

Aceptar este acuerdo deja constancia de que el registro se lleva de común acuerdo. Si no lo aceptas, puedes checar igual: el sistema marcará que falta el acuerdo.`;

export function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

export function isJourneyType(value: string): value is JourneyType {
  return value === "diurna" || value === "nocturna" || value === "mixta";
}

export function nextState(state: WorkState, type: EventType): WorkState | null {
  if (state === "fuera" && type === "entrada") return "en_jornada";
  if (state === "en_jornada" && type === "salida") return "fuera";
  if (state === "en_jornada" && type === "descanso_inicio") return "en_descanso";
  if (state === "en_descanso" && type === "descanso_fin") return "en_jornada";
  return null;
}

export function stateFromEvents(types: EventType[]): WorkState {
  let state: WorkState = "fuera";
  for (const type of types) {
    const next = nextState(state, type);
    if (!next) {
      throw new Error(`Transición inválida de ${state} con ${type}`);
    }
    state = next;
  }
  return state;
}

export function stateFromLast(type: EventType | null): WorkState {
  if (type === "entrada" || type === "descanso_fin") return "en_jornada";
  if (type === "descanso_inicio") return "en_descanso";
  return "fuera";
}

export type LedgerInstant = {
  type: EventType;
  at: number;
};

export type DaySummary = {
  workMs: number;
  ordinaryMs: number;
  extraMs: number;
  open: boolean;
};

export function summarizeShift(
  events: LedgerInstant[],
  journey: JourneyType,
  breakIsEffectiveTime: boolean,
  now: number,
  ordinaryMsCap?: number,
): DaySummary {
  let workMs = 0;
  let mode: "idle" | "work" | "break" = "idle";
  let mark = 0;

  const addUntil = (until: number, count: boolean) => {
    if (count && until > mark) workMs += until - mark;
  };

  for (const event of events) {
    if (event.type === "entrada") {
      if (mode !== "idle") throw new Error("entrada inesperada");
      mode = "work";
      mark = event.at;
    } else if (event.type === "descanso_inicio") {
      if (mode !== "work") throw new Error("descanso inesperado");
      addUntil(event.at, true);
      mode = "break";
      mark = event.at;
    } else if (event.type === "descanso_fin") {
      if (mode !== "break") throw new Error("fin de descanso inesperado");
      addUntil(event.at, breakIsEffectiveTime);
      mode = "work";
      mark = event.at;
    } else if (event.type === "salida") {
      if (mode === "work") addUntil(event.at, true);
      else if (mode === "break") addUntil(event.at, breakIsEffectiveTime);
      else throw new Error("salida inesperada");
      mode = "idle";
    }
  }

  if (mode === "work") addUntil(now, true);
  if (mode === "break") addUntil(now, breakIsEffectiveTime);

  const cap = ordinaryMsCap ?? DAILY_ORDINARY_MS[journey];
  return {
    workMs,
    ordinaryMs: Math.min(workMs, cap),
    extraMs: Math.max(0, workMs - cap),
    open: mode !== "idle",
  };
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${hours} h ${pad(minutes)} min ${pad(seconds)} s`;
}

export function formatHoursMinutes(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds > 0 && totalSeconds < 60) {
    return `${totalSeconds} s`;
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  if (seconds === 0) return `${hours} h ${pad(minutes)} min`;
  return `${hours} h ${pad(minutes)} min ${pad(seconds)} s`;
}

export function folioFromId(id: string): string {
  return `EVT-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function zonedDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function mondayOfWeek(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  const weekday = new Date(utc).getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  const monday = new Date(utc - offset * 24 * 60 * 60 * 1000);
  return monday.toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + days);
  return new Date(utc).toISOString().slice(0, 10);
}

/** Instante UTC en que empieza el día civil en la zona del centro de trabajo. */
export function startOfZonedDay(isoDate: string, timeZone: string): number {
  let lo = Date.parse(`${addDays(isoDate, -1)}T00:00:00.000Z`);
  let hi = Date.parse(`${addDays(isoDate, 1)}T12:00:00.000Z`);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (zonedDay(new Date(mid).toISOString(), timeZone) < isoDate) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export type CivilDaySummary = DaySummary & {
  entradaAt: number | null;
  salidaAt: number | null;
  descansoMs: number;
};

/**
 * Suma solo el tiempo que cae en el día civil indicado.
 * Un turno nocturno que cruza medianoche reparte sus horas reales entre ambos días.
 */
export function summarizeCivilDay(
  events: LedgerInstant[],
  date: string,
  timeZone: string,
  journey: JourneyType,
  breakIsEffectiveTime: boolean,
  now: number,
  ordinaryMsCap?: number,
): CivilDaySummary {
  const dayStart = startOfZonedDay(date, timeZone);
  const dayEnd = startOfZonedDay(addDays(date, 1), timeZone);
  let workMs = 0;
  let descansoMs = 0;
  let entradaAt: number | null = null;
  let salidaAt: number | null = null;
  let mode: "idle" | "work" | "break" = "idle";
  let mark = 0;
  let shiftEntrada: number | null = null;

  const overlap = (from: number, to: number) =>
    Math.max(0, Math.min(to, dayEnd) - Math.max(from, dayStart));

  const touchShift = () => {
    if (shiftEntrada !== null && entradaAt === null) entradaAt = shiftEntrada;
  };

  const addWork = (until: number) => {
    const slice = overlap(mark, until);
    if (slice > 0) {
      workMs += slice;
      touchShift();
    }
  };

  const addBreak = (until: number) => {
    const slice = overlap(mark, until);
    if (slice > 0) {
      descansoMs += slice;
      touchShift();
      if (breakIsEffectiveTime) workMs += slice;
    }
  };

  for (const event of events) {
    if (event.type === "entrada") {
      if (mode !== "idle") throw new Error("entrada inesperada");
      mode = "work";
      mark = event.at;
      shiftEntrada = event.at;
    } else if (event.type === "descanso_inicio") {
      if (mode !== "work") throw new Error("descanso inesperado");
      addWork(event.at);
      mode = "break";
      mark = event.at;
    } else if (event.type === "descanso_fin") {
      if (mode !== "break") throw new Error("fin de descanso inesperado");
      addBreak(event.at);
      mode = "work";
      mark = event.at;
    } else if (event.type === "salida") {
      if (mode === "work") addWork(event.at);
      else if (mode === "break") addBreak(event.at);
      else throw new Error("salida inesperada");
      if (overlap(shiftEntrada ?? event.at, event.at) > 0 || (shiftEntrada !== null && shiftEntrada < dayEnd && event.at > dayStart)) {
        touchShift();
        salidaAt = event.at;
      }
      mode = "idle";
      shiftEntrada = null;
    }
  }

  if (mode === "work") addWork(now);
  if (mode === "break") addBreak(now);
  if (mode !== "idle" && shiftEntrada !== null && shiftEntrada < dayEnd && now > dayStart) {
    touchShift();
  }

  const cap = ordinaryMsCap ?? DAILY_ORDINARY_MS[journey];
  return {
    workMs,
    ordinaryMs: Math.min(workMs, cap),
    extraMs: Math.max(0, workMs - cap),
    open: mode !== "idle" && (entradaAt !== null || (shiftEntrada !== null && shiftEntrada < dayEnd)),
    entradaAt,
    salidaAt: mode !== "idle" ? null : salidaAt,
    descansoMs,
  };
}

export type TimeEventDto = {
  id: string;
  folio: string;
  type: EventType;
  deviceTime: string;
  serverTime: string;
  skewMs: number;
  hash: string;
  hashShort: string;
  method: string;
  clockSkewAlert: boolean;
};

export type SessionDto = {
  person: { id: string; fullName: string; employeeCode: string };
  company: { legalName: string; breaksEnabled: boolean };
  workplace: { id: string; name: string; timeZone: string };
  relation: {
    id: string;
    journeyType: JourneyType;
    breakIsEffectiveTime: boolean;
    agreementAccepted: boolean;
    role: import("./rules").AppRole;
  };
  state: WorkState;
  chainIntact: boolean;
  todayEvents: TimeEventDto[];
  activeShiftEvents: TimeEventDto[];
};

export type DayBreakdownDto = {
  date: string;
  entrada: string | null;
  salida: string | null;
  descansoMs: number;
  workMs: number;
  ordinaryMs: number;
  extraMs: number;
  open: boolean;
};

export type WeekBreakdownDto = {
  from: string;
  to: string;
  workMs: number;
  ordinaryMs: number;
  extraMs: number;
  weeklyOrdinaryCapMs: number;
  weeklyExtraCapMs: number;
  nearWeeklyCap: boolean;
  overWeeklyOrdinary: boolean;
  overWeeklyExtra: boolean;
  days: DayBreakdownDto[];
};

export type JornadaResumenDto = {
  timeZone: string;
  journeyType: JourneyType;
  rules: {
    version: number;
    vigenteDesde: string;
    origen: string;
    topeSemanalHoras: number;
    extraSemanalHoras: number;
    jornadaOrdinariaHoras: number;
  };
  today: DayBreakdownDto;
  week: WeekBreakdownDto;
};

export type LftRuleDto = {
  id: string;
  version: number;
  vigenteDesde: string;
  origen: string;
  publishedAt: string;
  payload: import("./rules").LftRulePayload;
};

export {
  canPublishRules,
  classifyDay,
  defaultLegalVersions,
  isAppRole,
  legalPayloadForYear,
  ordinaryHoursFor,
  parseRulePayload,
  rulesInForce,
  summarizeWeek,
} from "./rules";
export type { AppRole, LftRulePayload, LftRuleVersion } from "./rules";
