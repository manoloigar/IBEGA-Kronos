import {
  AGREEMENT_TEXT,
  AGREEMENT_VERSION,
  EventType,
  JourneyType,
  SessionDto,
  TimeEventDto,
  WorkState,
  formatDuration,
  nextState,
  summarizeShift,
  zonedDay,
} from "@kronos/domain";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, acceptAgreement, fetchSession } from "../api";
import { Brand } from "../Brand";
import { OutboxItem, enqueue, flushOutbox, listOutbox, removeOutbox } from "../queue";

const stateLabel: Record<WorkState, string> = {
  fuera: "Fuera de jornada",
  en_jornada: "En jornada",
  en_descanso: "En descanso",
};

const typeLabel: Record<EventType, string> = {
  entrada: "Entrada",
  salida: "Salida",
  descanso_inicio: "Inicio de descanso",
  descanso_fin: "Fin de descanso",
};

const journeyLabel: Record<JourneyType, string> = {
  diurna: "Diurna · 8 h ordinarias",
  nocturna: "Nocturna · 7 h ordinarias",
  mixta: "Mixta · 7.5 h ordinarias",
};

const agreementBody = AGREEMENT_TEXT.trim().split(/\n\s*\n/).slice(1);

type ShownEvent = {
  id: string;
  type: EventType;
  at: string;
  serverTime?: string;
  folio: string;
  hashShort?: string;
  pending: boolean;
  clockSkewAlert?: boolean;
  skewMs?: number;
};

function formatWhen(iso: string, timeZone: string, withZone = false) {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    ...(withZone ? { timeZoneName: "short" as const } : {}),
  }).format(new Date(iso));
}

function zoneName(date: Date, timeZone: string) {
  return (
    new Intl.DateTimeFormat("es-MX", { timeZone, timeZoneName: "short" })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value ?? timeZone
  );
}

function formatDay(iso: string, timeZone: string) {
  const text = new Intl.DateTimeFormat("es-MX", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function applyPending(state: WorkState, outbox: OutboxItem[]) {
  let current = state;
  const applied: OutboxItem[] = [];
  for (const item of outbox) {
    if (item.status === "error") break;
    const next = nextState(current, item.type);
    if (!next) break;
    current = next;
    applied.push(item);
  }
  return { state: current, applied };
}

export function ClockScreen({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const [session, setSession] = useState<SessionDto | null>(null);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  async function reload() {
    const [nextSession, queued] = await Promise.all([
      fetchSession(token),
      listOutbox(),
    ]);
    setSession(nextSession);
    setOutbox(queued);
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (navigator.onLine) await flushOutbox(token);
        if (!cancelled) await reload();
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) onLogout();
        else if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "No se pudo sincronizar.");
          setOutbox(await listOutbox());
        }
      }
    })();
    const clock = window.setInterval(() => setNow(new Date()), 1000);
    const onNetwork = () => setOnline(navigator.onLine);
    window.addEventListener("online", onNetwork);
    window.addEventListener("offline", onNetwork);
    return () => {
      cancelled = true;
      window.clearInterval(clock);
      window.removeEventListener("online", onNetwork);
      window.removeEventListener("offline", onNetwork);
    };
  }, [token, onLogout]);

  useEffect(() => {
    if (!showAgreement) return;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowAgreement(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showAgreement]);

  useEffect(() => {
    if (!online) return;
    const timer = window.setInterval(() => {
      void flushOutbox(token)
        .then(() => reload())
        .catch((caught: unknown) => {
          if (caught instanceof ApiError && caught.status === 401) onLogout();
        });
    }, 8000);
    return () => window.clearInterval(timer);
  }, [online, token, onLogout]);

  const view = useMemo(() => {
    if (!session) return null;
    const pending = applyPending(session.state, outbox);
    const serverEvents: ShownEvent[] = [
      ...session.activeShiftEvents,
      ...session.todayEvents.filter(
        (event) => !session.activeShiftEvents.some((active) => active.id === event.id),
      ),
    ].map(showServer);
    const pendingEvents: ShownEvent[] = pending.applied.map((item) => ({
      id: item.id,
      type: item.type,
      at: item.deviceTime,
      folio: `EVT-${item.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
      pending: true,
    }));
    const merged = [...serverEvents, ...pendingEvents].sort((a, b) =>
      a.at.localeCompare(b.at),
    );
    const open: ShownEvent[] = [];
    for (const event of merged) {
      if (event.type === "entrada") open.splice(0, open.length, event);
      else open.push(event);
      if (event.type === "salida") open.splice(0, open.length);
    }
    const summarySource = (pending.state === "fuera" ? merged : open).filter((event) => {
      if (pending.state !== "fuera") return true;
      return zonedDay(event.at, session.workplace.timeZone) === zonedDay(now.toISOString(), session.workplace.timeZone);
    });
    let summary = null;
    try {
      summary = summarizeShift(
        summarySource.map((event) => ({
          type: event.type,
          at: new Date(event.serverTime ?? event.at).getTime(),
        })),
        session.relation.journeyType,
        session.relation.breakIsEffectiveTime,
        now.getTime(),
        { ref: session.relation._sync_ref }
      );
    } catch {
      summary = null;
    }
    const entrada = [...open].reverse().find((event) => event.type === "entrada") ?? null;
    const latest = open.at(-1) ?? merged.at(-1) ?? null;
    return { ...pending, summary, entrada, latest, merged };
  }, [session, outbox, now]);

  async function punch(type: EventType) {
    setBusy(true);
    setError("");
    const item: OutboxItem = {
      id: crypto.randomUUID(),
      type,
      deviceTime: new Date().toISOString(),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    try {
      await enqueue(item);
      setOutbox(await listOutbox());
      if (navigator.onLine) await flushOutbox(token);
      await reload();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onLogout();
        return;
      }
      setError(caught instanceof Error ? caught.message : "No se pudo guardar el checado.");
      setOutbox(await listOutbox());
    } finally {
      setBusy(false);
    }
  }

  async function onAccept() {
    setBusy(true);
    setError("");
    try {
      await acceptAgreement(token);
      setShowAgreement(false);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo guardar el acuerdo.");
    } finally {
      setBusy(false);
    }
  }

  if (!session || !view) {
    return (
      <main className="shell shell-center">
        <Brand />
        <p className="lede">Cargando registro…</p>
        {error ? (
          <p className="banner bad" role="alert">
            {error}
          </p>
        ) : null}
      </main>
    );
  }

  const primary: { type: EventType; label: string } | null =
    view.state === "fuera"
      ? { type: "entrada", label: "Registrar entrada" }
      : view.state === "en_jornada"
        ? { type: "salida", label: "Registrar salida" }
        : { type: "descanso_fin", label: "Terminar descanso" };

  return (
    <main className="shell">
      <header className="mast">
        <Brand compact />
        <button className="text" type="button" onClick={onLogout}>
          Salir
        </button>
      </header>
      <p className={online ? "status" : "status offline"}>
        <span>
          {online ? (outbox.length ? "Pendiente de sincronizar" : "En línea") : "Sin conexión"}
        </span>
      </p>
      {!online ? <p className="status-note">El checado se guarda en este dispositivo.</p> : null}
      <h1 className="person">{session.person.fullName}</h1>
      <p className="meta">{formatDay(now.toISOString(), session.workplace.timeZone)}</p>
      <p className="clock">{formatWhen(now.toISOString(), session.workplace.timeZone)}</p>
      <p className="meta">
        {journeyLabel[session.relation.journeyType]} · {zoneName(now, session.workplace.timeZone)}
      </p>

      {!session.relation.agreementAccepted ? (
        <div className="notice">
          <p>Falta aceptar el acuerdo de registro. Puedes checar.</p>
          <button className="link" type="button" onClick={() => setShowAgreement(true)}>
            Leer y aceptar
          </button>
        </div>
      ) : null}
      {!session.chainIntact ? (
        <p className="banner bad">La cadena de integridad no coincide. Avisa a RH.</p>
      ) : null}
      {error ? (
        <p className="banner bad" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card">
        <dl>
          <div>
            <dt>Estado</dt>
            <dd>{stateLabel[view.state]}</dd>
          </div>
          <div>
            <dt>Entrada real</dt>
            <dd>
              {view.entrada
                ? formatWhen(view.entrada.serverTime ?? view.entrada.at, session.workplace.timeZone)
                : "Sin entrada abierta"}
            </dd>
          </div>
          {view.latest ? (
            <div>
              <dt>Folio</dt>
              <dd>
                <span className="folio">{view.latest.folio}</span>
                {view.latest.pending ? <span className="tag">Pendiente</span> : null}
                {view.latest.hashShort ? <span className="hash">{view.latest.hashShort}</span> : null}
              </dd>
            </div>
          ) : null}
        </dl>
        {view.summary && view.summary.workMs > 0 ? (
          <div className="hours">
            <p className="hours-label">Total real</p>
            <p className="hours-value">
              <span>{formatDuration(view.summary.workMs)}</span>
              {view.summary.open ? <span className="hours-open">en curso</span> : null}
            </p>
            {view.summary.extraMs > 0 ? (
              <p className="hours-split">
                <span>{formatDuration(view.summary.ordinaryMs)} ordinarias</span>
                <span>{formatDuration(view.summary.extraMs)} extra</span>
              </p>
            ) : null}
            {outbox.some((item) => item.status === "pending") ? (
              <p className="meta">El desglose usa la hora del dispositivo hasta que sincronice.</p>
            ) : null}
          </div>
        ) : null}
        {view.latest?.clockSkewAlert ? (
          <p className="banner warn">
            Desfase de reloj de {formatDuration(Math.abs(view.latest.skewMs ?? 0))}. La hora de
            referencia es la del servidor: {formatWhen(view.latest.serverTime ?? view.latest.at, session.workplace.timeZone)}.
          </p>
        ) : null}
        {primary ? (
          <button className="primary" type="button" disabled={busy} onClick={() => void punch(primary.type)}>
            {primary.label}
          </button>
        ) : null}
        <p className="hint">Se guardará la hora real de este dispositivo.</p>
        {view.state === "en_jornada" && session.company.breaksEnabled ? (
          <>
            <button className="secondary" type="button" disabled={busy} onClick={() => void punch("descanso_inicio")}>
              Iniciar descanso
            </button>
            <p className="hint">Opcional · 30 min en jornada continua</p>
          </>
        ) : null}
        {session.chainIntact ? <p className="quiet">Integridad del registro verificada.</p> : null}
      </section>

      <section className="history">
        <h2 className="section-label">Movimientos</h2>
        {view.merged.length === 0 ? <p className="empty">Todavía no hay checados hoy.</p> : null}
        <ul className="log">
          {view.merged.map((event) => (
            <li key={event.id}>
              <span className="log-main">
                <span>{typeLabel[event.type]}</span>
                <span className={event.pending ? "tag" : "hash"}>
                  {event.pending ? "Pendiente" : event.folio}
                </span>
              </span>
              <time dateTime={event.serverTime ?? event.at}>
                {formatWhen(event.serverTime ?? event.at, session.workplace.timeZone)}
              </time>
            </li>
          ))}
        </ul>
        {outbox.filter((item) => item.status === "error").map((item) => (
          <div className="banner bad" key={item.id}>
            <p>{item.error}</p>
            <button className="secondary" type="button" onClick={() => void removeOutbox(item.id).then(() => listOutbox().then(setOutbox))}>
              Descartar checado local
            </button>
          </div>
        ))}
      </section>
      <p className="footnote">
        Las horas que se muestran son las reales. Lo que pasa de la jornada ordinaria se desglosa como tiempo extra.
      </p>

      {showAgreement ? (
        <div className="modal" onMouseDown={() => setShowAgreement(false)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="acuerdo-titulo"
            tabIndex={-1}
            ref={dialogRef}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="acuerdo-titulo">Acuerdo de registro</h2>
            <p className="meta sheet-version">Versión {AGREEMENT_VERSION}</p>
            <div className="sheet-body">
              {agreementBody.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </div>
            <div className="sheet-actions">
              <button className="primary" type="button" disabled={busy} onClick={() => void onAccept()}>
                Aceptar acuerdo
              </button>
              <button className="secondary" type="button" onClick={() => setShowAgreement(false)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function showServer(event: TimeEventDto): ShownEvent {
  return {
    id: event.id,
    type: event.type,
    at: event.serverTime,
    serverTime: event.serverTime,
    folio: event.folio,
    hashShort: event.hashShort,
    pending: false,
    clockSkewAlert: event.clockSkewAlert,
    skewMs: event.skewMs,
  };
}
