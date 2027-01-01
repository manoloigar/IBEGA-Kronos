import { useState } from "react";
import { Card, ExampleBanner, Kpi, Label, Row } from "../ui";

export function IncidentsScreen({ compact }: { compact: boolean }) {
  const [signed, setSigned] = useState(false);
  return (
    <div className="stack">
      <ExampleBanner>
        Datos de ejemplo. Las correcciones con firma de ambas partes se conectarán al libro en el siguiente incremento.
      </ExampleBanner>
      <div className={compact ? "kpi-grid one" : "kpi-grid three"}>
        <Kpi label="Pendientes de tu firma" value="1" detail="Corrección de salida" warn />
        <Kpi label="En revisión" value="1" detail="Solicitud enviada al supervisor" />
        <Kpi label="Resueltas" value="3" detail="Con firma de ambas partes" />
      </div>
      <Card>
        <Label>Corrección propuesta por tu supervisor</Label>
        <p className="copy">
          Salida de ejemplo: se propone 5:45 p.m. CST en lugar de 6:02 p.m. CST. Motivo: la salida se
          registró después de cerrar. El evento original no se edita; al firmar ambas partes se agrega
          un evento de corrección.
        </p>
        <Row label="Firma del supervisor" value="Hecha · 10:14 a.m. CST" />
        <Row label="Tu firma" value={signed ? "Hecha · ahora" : "Pendiente"} warn={!signed} />
        <div className="actions">
          <button className="primary inline" type="button" disabled={signed} onClick={() => setSigned(true)}>
            {signed ? "Corrección firmada" : "Firmar y confirmar"}
          </button>
          <button className="secondary inline" type="button">
            No estoy de acuerdo
          </button>
        </div>
      </Card>
      <Card>
        <Label>Tu solicitud en revisión</Label>
        <Row label="Evento" value="Entrada de ejemplo · 8:31 a.m." />
        <Row label="Hora propuesta" value="8:01 a.m. CST" />
        <Row label="Motivo" value="Olvidé checar al llegar" />
        <Row label="Estado" value="Esperando al supervisor" warn />
      </Card>
      <button className="secondary" type="button">
        Solicitar corrección
      </button>
    </div>
  );
}
