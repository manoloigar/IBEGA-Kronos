import {
  AGREEMENT_TEXT,
  AGREEMENT_VERSION,
  EventType,
  JourneyType,
  JornadaResumenDto,
  SessionDto,
  TimeEventDto,
  WorkState,
  formatHoursMinutes,
  nextState,
  summarizeShift,
  zonedDay,
} from "@kronos/domain";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, acceptAgreement, fetchJornada, fetchSession } from "../api";
import { formatDay, formatWhen, zoneName } from "../format";
import { OutboxItem, enqueue, flushOutbox, listOutbox, removeOutbox } from "../queue";
import { Card, Disclosure, Kpi, Notice, Row } from "../ui";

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
  onNavigate,
  compact,
}: {
  token: string;
  onLogout: () => void;
  onNavigate: (screen: "incidencias") => void;
  compact: boolean;
}) {
  const [session, setSession] = useState<SessionDto | null>(null);
  const [jornada, setJornada] = useState<JornadaResumenDto | null>(null);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [openHist, setOpenHist] = useState(!compact);
  const [openInc, setOpenInc] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  async function reload() {
    const [nextSession, queued, resumen] = await Promise.all([
      fetchSession(token),
      listOutbox(),
      fetchJornada(token).catch(() => null),
    ]);
    setSession(nextSession);
    setOutbox(queued);
    if (resumen) setJornada(resumen);
  }

  useEffect(() => {
    setOpenHist(!compact);
  }, [compact]);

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
      <div className="loading-block">
        <p>Cargando registro…</p>
        {error ? (
          <p className="banner bad" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  const primary: { type: EventType; label: string } | null =
    view.state === "fuera"
      ? { type: "entrada", label: "Registrar entrada" }
      : view.state === "en_jornada"
        ? { type: "salida", label: "Registrar salida" }
        : { type: "descanso_fin", label: "Terminar descanso" };

  const weekOrdinary = jornada
    ? `${formatHoursMinutes(jornada.week.ordinaryMs)} de ${jornada.rules.topeSemanalHoras} h`
    : "Sin acumulado todavía";
  const weekExtra = jornada
    ? `${formatHoursMinutes(jornada.week.extraMs)} de ${jornada.rules.extraSemanalHoras} h`
    : "Sin extra todavía";

  return (
    <div className={compact ? "split-one" : "split-two"}>
      <div className="stack">
        {!online ? (
          <Notice>Sin conexión · el checado se guardará en este dispositivo y se sincronizará.</Notice>
        ) : null}
        <div className={compact ? "hero center" : "hero"}>
          <p className={online ? "status" : "status offline"}>
            {online ? (outbox.length ? "Pendiente de sincronizar" : "En línea") : "Sin conexión"}
          </p>
          <h2 className="person">{session.person.fullName}</h2>
          <p className="meta">{formatDay(now.toISOString(), session.workplace.timeZone)}</p>
          <p className="clock">{formatWhen(now.toISOString(), session.workplace.timeZone)}</p>
          <p className="meta">
            {journeyLabel[session.relation.journeyType]} · {zoneName(now, session.workplace.timeZone)}
          </p>
        </div>

        {!session.relation.agreementAccepted ? (
          <Notice
            action={
              <button className="link" type="button" onClick={() => setShowAgreement(true)}>
                Leer y aceptar
              </button>
            }
          >
            Falta aceptar el acuerdo de registro. Puedes checar.
          </Notice>
        ) : null}
        {!session.chainIntact ? (
          <p className="banner bad">La cadena de integridad no coincide. Avisa a RH.</p>
        ) : null}
        {error ? (
          <p className="banner bad" role="alert">
            {error}
          </p>
        ) : null}

        <Card>
          <Row label="Estado" value={stateLabel[view.state]} />
          <Row
            label="Entrada real"
            value={
              view.entrada
                ? `${formatWhen(view.entrada.serverTime ?? view.entrada.at, session.workplace.timeZone)} ${zoneName(now, session.workplace.timeZone)}`
                : "Sin entrada abierta"
            }
          />
          {view.latest ? (
            <Row
              label="Folio"
              value={view.latest.folio}
              sub={view.latest.pending ? "Pendiente de sincronizar" : view.latest.hashShort}
            />
          ) : null}
          <div className="hours">
            <p className="hours-label">Total real</p>
            <p className="hours-value">
              <span>{view.summary ? formatHoursMinutes(view.summary.workMs) : "0 h 00 min"}</span>
              {view.summary?.open ? <span className="hours-open">en curso</span> : null}
            </p>
            {view.summary && view.summary.extraMs > 0 ? (
              <p className="hours-split">
                <span>{formatHoursMinutes(view.summary.ordinaryMs)} ordinarias</span>
                <span>{formatHoursMinutes(view.summary.extraMs)} extra</span>
              </p>
            ) : null}
          </div>
          {view.latest?.clockSkewAlert ? (
            <p className="banner warn">
              Desfase de reloj. La hora de referencia es la del servidor:{" "}
              {formatWhen(view.latest.serverTime ?? view.latest.at, session.workplace.timeZone, true)}.
            </p>
          ) : null}
          <div className="punch-dock">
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
          </div>
          {session.chainIntact ? <p className="quiet">Integridad del registro verificada.</p> : null}
        </Card>

        <Notice
          action={
            <button className="link" type="button" onClick={() => onNavigate("incidencias")}>
              Ver incidencia
            </button>
          }
        >
          1 corrección de ejemplo pendiente de tu firma.
        </Notice>
      </div>

      <div className="stack">
        {!compact ? (
          <div className="kpi-grid two">
            <Kpi
              label="Semana"
              value={jornada ? formatHoursMinutes(jornada.week.ordinaryMs) : "—"}
              detail={weekOrdinary}
              warn={Boolean(jornada?.week.nearWeeklyCap || jornada?.week.overWeeklyOrdinary)}
            />
            <Kpi
              label="Extra semanal"
              value={jornada ? formatHoursMinutes(jornada.week.extraMs) : "—"}
              detail={`${weekExtra} · se pagan al doble`}
              warn={Boolean(jornada?.week.overWeeklyExtra)}
            />
          </div>
        ) : null}
        <Disclosure
          title="Historial del día y la semana"
          summary={`${view.merged.length} movimientos hoy · ${jornada ? formatHoursMinutes(jornada.week.workMs) : "sin acumulado"} en la semana`}
          open={openHist}
          onToggle={() => setOpenHist((value) => !value)}
        >
          {view.merged.length === 0 ? <p className="empty">Todavía no hay checados hoy.</p> : null}
          <ul className="log">
            {view.merged.map((event) => (
              <li key={event.id}>
                <span className="log-main">
                  <span>{typeLabel[event.type]}</span>
                  <span className={event.pending ? "tag" : "hash"}>
                    {event.pending ? "Pendiente" : `${event.folio}${event.hashShort ? ` · ${event.hashShort}` : ""}`}
                  </span>
                </span>
                <time dateTime={event.serverTime ?? event.at}>
                  {formatWhen(event.serverTime ?? event.at, session.workplace.timeZone)}
                </time>
              </li>
            ))}
          </ul>
          {jornada ? (
            <>
              <Row
                label="Descanso"
                value={
                  jornada.today.descansoMs
                    ? `${formatHoursMinutes(jornada.today.descansoMs)} · ${session.relation.breakIsEffectiveTime ? "computa (no pudo salir)" : "no computa (pudo salir)"}`
                    : "Sin descanso registrado"
                }
              />
              <Row
                label="Semana en curso"
                value={`${formatHoursMinutes(jornada.week.ordinaryMs)} de ${jornada.rules.topeSemanalHoras} h`}
              />
            </>
          ) : null}
        </Disclosure>
        <Disclosure
          title="Incidencias y correcciones"
          summary="1 corrección de ejemplo pendiente de firma"
          badge="1 pendiente"
          open={openInc}
          onToggle={() => setOpenInc((value) => !value)}
        >
          <p className="example-banner">Datos de ejemplo. El flujo de firmas llega en el siguiente incremento.</p>
          <Row label="Salida de ejemplo" value="Propuesta 5:45 p.m. · registrada 6:02 p.m." />
          <Row label="Firma del supervisor" value="Hecha · 10:14 a.m. CST" />
          <Row label="Tu firma" value="Pendiente" warn />
          <div className="actions">
            <button className="secondary" type="button" onClick={() => onNavigate("incidencias")}>
              Revisar y firmar
            </button>
          </div>
        </Disclosure>
        {outbox
          .filter((item) => item.status === "error")
          .map((item) => (
            <div className="banner bad" key={item.id}>
              <p>{item.error}</p>
              <button
                className="secondary"
                type="button"
                onClick={() => void removeOutbox(item.id).then(() => listOutbox().then(setOutbox))}
              >
                Descartar checado local
              </button>
            </div>
          ))}
        <p className="footnote-inline">
          Las horas que se muestran son las reales. Lo que pasa de la jornada ordinaria se desglosa como tiempo extra.
        </p>
      </div>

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
    </div>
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
