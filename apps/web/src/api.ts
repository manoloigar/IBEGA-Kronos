import {
  AGREEMENT_TEXT,
  AGREEMENT_VERSION,
  JornadaResumenDto,
  LftRuleDto,
  LftRulePayload,
  SessionDto,
  TimeEventDto,
} from "@kronos/domain";

const storageKey = "kronos.session";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type StoredSession = { token: string; expiresAt: number };

export function loadToken(): string | null {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed.expiresAt < Date.now()) {
      localStorage.removeItem(storageKey);
      return null;
    }
    return parsed.token;
  } catch {
    localStorage.removeItem(storageKey);
    return null;
  }
}

export function saveToken(token: string) {
  const stored: StoredSession = {
    token,
    expiresAt: Date.now() + 12 * 60 * 60 * 1000,
  };
  localStorage.setItem(storageKey, JSON.stringify(stored));
}

export function clearToken() {
  localStorage.removeItem(storageKey);
}

export function deviceLabel() {
  return navigator.userAgent.slice(0, 180);
}

async function parse(response: Response) {
  const text = await response.text();
  const body = text ? (JSON.parse(text) as { message?: string | string[] }) : {};
  if (!response.ok) {
    const message = Array.isArray(body.message)
      ? body.message.join(" ")
      : (body.message ?? "No se pudo completar la operación.");
    throw new ApiError(response.status, message);
  }
  return body;
}

export async function login(employeeCode: string, pin: string) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ employeeCode, pin, deviceLabel: deviceLabel() }),
  });
  const body = (await parse(response)) as { token: string };
  saveToken(body.token);
  return body.token;
}

export async function fetchSession(token: string): Promise<SessionDto> {
  const response = await fetch("/api/auth/me", {
    headers: { authorization: `Bearer ${token}` },
  });
  return (await parse(response)) as SessionDto;
}

export async function postEvent(
  token: string,
  input: { id: string; type: string; deviceTime: string },
): Promise<TimeEventDto> {
  const response = await fetch("/api/events", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...input, deviceLabel: deviceLabel() }),
  });
  return (await parse(response)) as TimeEventDto;
}

export async function fetchJornada(token: string): Promise<JornadaResumenDto> {
  const response = await fetch("/api/jornada/resumen", {
    headers: { authorization: `Bearer ${token}` },
  });
  return (await parse(response)) as JornadaResumenDto;
}

export async function fetchRules(token: string): Promise<LftRuleDto[]> {
  const response = await fetch("/api/rules", {
    headers: { authorization: `Bearer ${token}` },
  });
  return (await parse(response)) as LftRuleDto[];
}

export async function publishRule(
  token: string,
  input: { vigenteDesde: string; origen: string; payload: LftRulePayload },
): Promise<LftRuleDto> {
  const response = await fetch("/api/rules", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return (await parse(response)) as LftRuleDto;
}

export async function acceptAgreement(token: string) {
  const response = await fetch("/api/agreements/accept", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ deviceLabel: deviceLabel() }),
  });
  await parse(response);
}

export { AGREEMENT_TEXT, AGREEMENT_VERSION };
