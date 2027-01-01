export type JourneyType = "diurna" | "nocturna" | "mixta";

export type LftRulePayload = {
  jornadaDiurnaHoras: number;
  jornadaNocturnaHoras: number;
  jornadaMixtaHoras: number;
  diurnaInicio: string;
  diurnaFin: string;
  nocturnaInicio: string;
  nocturnaFin: string;
  mixtaUmbralHoras: number;
  topeSemanalHoras: number;
  extraSemanalHoras: number;
  extraDiariaHoras: number;
  extraDiasMax: number;
  extraExcedenteSemanalHoras: number;
  topeDiarioTotalHoras: number;
  descansoMinutos: number;
  alertaTopeSemanalPct: number;
};

export type LftRuleVersion = {
  id: string;
  version: number;
  vigenteDesde: string;
  origen: string;
  payload: LftRulePayload;
  publishedAt: string;
};

export const LEGAL_ORIGIN = "DOF 1-may-2026, transitorios segundo y cuarto; LFT arts. 59 a 68";

const BASE_PAYLOAD: Omit<
  LftRulePayload,
  "topeSemanalHoras" | "extraSemanalHoras"
> = {
  jornadaDiurnaHoras: 8,
  jornadaNocturnaHoras: 7,
  jornadaMixtaHoras: 7.5,
  diurnaInicio: "06:00",
  diurnaFin: "20:00",
  nocturnaInicio: "20:00",
  nocturnaFin: "06:00",
  mixtaUmbralHoras: 3.5,
  extraDiariaHoras: 4,
  extraDiasMax: 4,
  extraExcedenteSemanalHoras: 4,
  topeDiarioTotalHoras: 12,
  descansoMinutos: 30,
  alertaTopeSemanalPct: 90,
};

/** Topes semanales del decreto DOF 1-may-2026. */
export const LEGAL_WEEKLY_CAPS: Record<
  number,
  { topeSemanalHoras: number; extraSemanalHoras: number }
> = {
  2026: { topeSemanalHoras: 48, extraSemanalHoras: 9 },
  2027: { topeSemanalHoras: 46, extraSemanalHoras: 9 },
  2028: { topeSemanalHoras: 44, extraSemanalHoras: 10 },
  2029: { topeSemanalHoras: 42, extraSemanalHoras: 11 },
  2030: { topeSemanalHoras: 40, extraSemanalHoras: 12 },
};

export function legalPayloadForYear(year: number): LftRulePayload {
  const caps = LEGAL_WEEKLY_CAPS[year] ?? LEGAL_WEEKLY_CAPS[year < 2026 ? 2026 : 2030];
  return { ...BASE_PAYLOAD, ...caps };
}

export function defaultLegalVersions(): Omit<LftRuleVersion, "id" | "publishedAt">[] {
  return [2026, 2027, 2028, 2029, 2030].map((year, index) => ({
    version: index + 1,
    vigenteDesde: `${year}-01-01`,
    origen: LEGAL_ORIGIN,
    payload: legalPayloadForYear(year),
  }));
}

export function rulesInForce(
  versions: LftRuleVersion[],
  isoDate: string,
): LftRuleVersion | null {
  const eligible = versions
    .filter((version) => version.vigenteDesde <= isoDate)
    .sort((a, b) => {
      if (a.vigenteDesde === b.vigenteDesde) return b.version - a.version;
      return b.vigenteDesde.localeCompare(a.vigenteDesde);
    });
  return eligible[0] ?? null;
}

export function ordinaryHoursFor(journey: JourneyType, rules: LftRulePayload): number {
  if (journey === "nocturna") return rules.jornadaNocturnaHoras;
  if (journey === "mixta") return rules.jornadaMixtaHoras;
  return rules.jornadaDiurnaHoras;
}

const HOUR_MS = 60 * 60 * 1000;

export type DayClassification = {
  workMs: number;
  ordinaryMs: number;
  extraMs: number;
  extraOverDailyCapMs: number;
  overDailyTotal: boolean;
};

export function classifyDay(
  workMs: number,
  journey: JourneyType,
  rules: LftRulePayload,
): DayClassification {
  const ordinaryCap = ordinaryHoursFor(journey, rules) * HOUR_MS;
  const extraDailyCap = rules.extraDiariaHoras * HOUR_MS;
  const dailyTotalCap = rules.topeDiarioTotalHoras * HOUR_MS;
  const ordinaryMs = Math.min(workMs, ordinaryCap);
  const extraMs = Math.max(0, workMs - ordinaryCap);
  return {
    workMs,
    ordinaryMs,
    extraMs,
    extraOverDailyCapMs: Math.max(0, extraMs - extraDailyCap),
    overDailyTotal: workMs > dailyTotalCap,
  };
}

export type WeekDayInput = {
  date: string;
  workMs: number;
  journey: JourneyType;
};

export type WeekSummary = {
  workMs: number;
  ordinaryMs: number;
  extraMs: number;
  weeklyOrdinaryCapMs: number;
  weeklyExtraCapMs: number;
  nearWeeklyCap: boolean;
  overWeeklyOrdinary: boolean;
  overWeeklyExtra: boolean;
  extraDays: number;
  overExtraDays: boolean;
  days: Array<DayClassification & { date: string }>;
};

export function summarizeWeek(
  days: WeekDayInput[],
  rules: LftRulePayload,
): WeekSummary {
  const classified = days.map((day) => ({
    date: day.date,
    ...classifyDay(day.workMs, day.journey, rules),
  }));
  const workMs = classified.reduce((sum, day) => sum + day.workMs, 0);
  const dailyOrdinaryMs = classified.reduce((sum, day) => sum + day.ordinaryMs, 0);
  const dailyExtraMs = classified.reduce((sum, day) => sum + day.extraMs, 0);
  const weeklyOrdinaryCapMs = rules.topeSemanalHoras * HOUR_MS;
  const weeklyExtraCapMs = rules.extraSemanalHoras * HOUR_MS;
  // Lo que cabe en cada jornada ordinaria, pero pasa del tope semanal, también es extra.
  const weeklyOverflowMs = Math.max(0, dailyOrdinaryMs - weeklyOrdinaryCapMs);
  const ordinaryMs = dailyOrdinaryMs - weeklyOverflowMs;
  const extraMs = dailyExtraMs + weeklyOverflowMs;
  const extraDays = classified.filter((day) => day.extraMs > 0).length;
  const alertAt = (rules.alertaTopeSemanalPct / 100) * weeklyOrdinaryCapMs;
  return {
    workMs,
    ordinaryMs,
    extraMs,
    weeklyOrdinaryCapMs,
    weeklyExtraCapMs,
    nearWeeklyCap: dailyOrdinaryMs >= alertAt && dailyOrdinaryMs < weeklyOrdinaryCapMs,
    overWeeklyOrdinary: dailyOrdinaryMs > weeklyOrdinaryCapMs,
    overWeeklyExtra: extraMs > weeklyExtraCapMs,
    extraDays,
    overExtraDays: extraDays > rules.extraDiasMax,
    days: classified,
  };
}

const RULE_NUMBER_FIELDS = [
  "jornadaDiurnaHoras",
  "jornadaNocturnaHoras",
  "jornadaMixtaHoras",
  "mixtaUmbralHoras",
  "topeSemanalHoras",
  "extraSemanalHoras",
  "extraDiariaHoras",
  "extraDiasMax",
  "extraExcedenteSemanalHoras",
  "topeDiarioTotalHoras",
  "descansoMinutos",
  "alertaTopeSemanalPct",
] as const;

const RULE_TIME_FIELDS = [
  "diurnaInicio",
  "diurnaFin",
  "nocturnaInicio",
  "nocturnaFin",
] as const;

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clockTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Acepta solo topes finitos y posibles. Un cero o un negativo no se publica. */
export function parseRulePayload(value: unknown): LftRulePayload | null {
  if (!value || typeof value !== "object") return null;
  const payload = value as Record<string, unknown>;
  for (const field of RULE_NUMBER_FIELDS) {
    if (!finiteNumber(payload[field])) return null;
  }
  for (const field of RULE_TIME_FIELDS) {
    if (!clockTime(payload[field])) return null;
  }
  const rule = payload as LftRulePayload;
  const journeyHours = [
    rule.jornadaDiurnaHoras,
    rule.jornadaNocturnaHoras,
    rule.jornadaMixtaHoras,
  ];
  if (journeyHours.some((hours) => hours <= 0 || hours > 12)) return null;
  if (rule.mixtaUmbralHoras <= 0 || rule.mixtaUmbralHoras > 12) return null;
  if (rule.topeSemanalHoras <= 0 || rule.topeSemanalHoras > 48) return null;
  if (rule.extraSemanalHoras < 0 || rule.extraSemanalHoras > 24) return null;
  if (rule.extraDiariaHoras < 0 || rule.extraDiariaHoras > 12) return null;
  if (!Number.isInteger(rule.extraDiasMax) || rule.extraDiasMax < 0 || rule.extraDiasMax > 7) {
    return null;
  }
  if (rule.extraExcedenteSemanalHoras < 0 || rule.extraExcedenteSemanalHoras > 24) return null;
  if (rule.topeDiarioTotalHoras <= 0 || rule.topeDiarioTotalHoras > 24) return null;
  if (rule.topeDiarioTotalHoras < Math.max(...journeyHours)) return null;
  if (rule.descansoMinutos < 30 || rule.descansoMinutos > 180) return null;
  if (rule.alertaTopeSemanalPct <= 0 || rule.alertaTopeSemanalPct > 100) return null;
  return rule;
}

export const APP_ROLES = ["trabajadora", "supervisor", "rh"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export function isAppRole(value: string): value is AppRole {
  return (APP_ROLES as readonly string[]).includes(value);
}

export function canPublishRules(role: string): boolean {
  return role === "rh";
}

export function hoursFromMs(ms: number): number {
  return ms / HOUR_MS;
}
