import { Card, ExampleBanner, Label, Row } from "../ui";

export function ExportScreen() {
  return (
    <div className="stack legal-screen">
      <ExampleBanner>
        Datos de ejemplo. El paquete real para STPS o juicio se genera en un incremento posterior.
      </ExampleBanner>
      <div className="legal-head">
        <p className="legal-brand">IBEGA Legal & Compliance</p>
        <p className="muted">Estilo Legal & Compliance para documentos oficiales</p>
      </div>
      <Card>
        <Label>Paquete de entrega</Label>
        <Row label="Destino" value="Inspección STPS" />
        <Row label="Periodo" value="1-nov-2026 a 1-ene-2027" />
        <Row label="Personas" value="Ana Pérez, Luis Mora (ejemplo)" />
        <Row label="Contenido" value="PDF, CSV/JSON de eventos y correcciones, manifiesto" />
        <Row label="Acuerdo de registro" value="Versión 2026-12-03" sub="hash de ejemplo 7c1a…e04d" />
        <Row label="Cadena de integridad" value="Verificada en el libro real cuando hay checados" />
        <Row label="Hash final" value="9c4e2b81…b17a (ejemplo)" />
        <Row label="Ancla diaria" value="Pendiente de implementar" />
        <p className="hash wrap">manifiesto.sha256 (ejemplo): 9c4e2b81a0f3c6d4e8b17a55</p>
        <div className="seal">Sello de integridad Ibega Legal & Compliance (ejemplo)</div>
        <div className="actions">
          <button className="primary inline" type="button">
            Generar paquete
          </button>
          <button className="secondary inline" type="button">
            Descargar PDF
          </button>
        </div>
      </Card>
    </div>
  );
}
