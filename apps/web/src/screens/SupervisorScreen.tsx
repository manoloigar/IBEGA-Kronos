import { useState } from "react";
import { EQUIPO_EJEMPLO } from "../ejemplo";
import { Card, ExampleBanner, Kpi, Label, Row } from "../ui";

export function SupervisorScreen({ compact }: { compact: boolean }) {
  const [auth, setAuth] = useState<"pendiente" | "autorizado" | "rechazado">("pendiente");
  const actions = (
    <div className="stack">
      <Card>
        <Label>Autorizar tiempo extra</Label>
        <p className="copy">
          Ana Pérez (ejemplo) pide quedarse hasta las 7:00 p.m. CST. Entrada real de ejemplo: 8:02 a.m.
          Si se autoriza, la salida se registra a la hora real, no a las 8 h.
        </p>
        <Row label="Motivo" value="Entrega de pedido a cliente (ejemplo)" />
        <Row label="Tope de esta persona" value="2 h extra autorizables hoy · legal 4 h" />
        <Row
          label="Estado"
          value={
            auth === "pendiente"
              ? "Pendiente"
              : auth === "autorizado"
                ? "Autorizado · en bitácora"
                : "Rechazado · en bitácora"
          }
          warn={auth === "pendiente"}
        />
        <div className="actions">
          <button className="primary inline" type="button" disabled={auth !== "pendiente"} onClick={() => setAuth("autorizado")}>
            Autorizar
          </button>
          <button className="secondary inline" type="button" disabled={auth !== "pendiente"} onClick={() => setAuth("rechazado")}>
            Rechazar
          </button>
        </div>
      </Card>
      <Card>
        <Label>Corrección con firma de ambas partes</Label>
        <p className="copy">
          Luis Mora (ejemplo) pide corregir una salida. Motivo: olvidó checar al salir. El evento
          original no se edita: se agregará uno de corrección.
        </p>
        <Row label="Firma del trabajador" value="Hecha · 2:14 p.m. CST" />
        <Row label="Firma del supervisor" value="Pendiente" warn />
        <div className="actions">
          <button className="secondary inline" type="button">
            Firmar y aprobar
          </button>
          <button className="secondary inline" type="button">
            Rechazar
          </button>
        </div>
      </Card>
    </div>
  );

  const team = (
    <div className="stack">
      <div className={compact ? "kpi-grid one" : "kpi-grid three"}>
        <Kpi label="En jornada" value="3" detail="de 6 asignadas" />
        <Kpi label="Alertas" value="3" detail="Topes y salida abierta" warn />
        <Kpi label="Firmas" value="1" detail="Corrección pendiente" warn />
      </div>
      <Card>
        <Label>Asistencia del equipo · datos de ejemplo</Label>
        <div className="team-list">
          {EQUIPO_EJEMPLO.map((person) => (
            <article key={person.nombre} className="team-row">
              <div className="team-head">
                <strong>{person.nombre}</strong>
                <span>{person.estado}</span>
              </div>
              <p>
                {person.jornada} · Entrada {person.entrada}
              </p>
              <p>
                Hoy {person.hoy} · Semana {person.semana} · Extra {person.extra}
              </p>
              {person.alerta ? <p className="warn-text">{person.alerta}</p> : null}
            </article>
          ))}
        </div>
      </Card>
    </div>
  );

  return (
    <div className="stack">
      <ExampleBanner />
      <div className={compact ? "split-one" : "split-two"}>
        {actions}
        {team}
      </div>
    </div>
  );
}
