import { Card, ExampleBanner, Kpi, Label, Row } from "../ui";

export function HrScreen({
  compact,
  onNavigate,
}: {
  compact: boolean;
  onNavigate: (screen: "exportar" | "reglas") => void;
}) {
  return (
    <div className="stack">
      <ExampleBanner />
      <div className={compact ? "kpi-grid two" : "kpi-grid four"}>
        <Kpi label="Personas en jornada" value="12 de 18" />
        <Kpi label="Sin salida aún" value="2" warn />
        <Kpi label="Sin acuerdo" value="1" detail="Puede checar; debilita la prueba" warn />
        <Kpi label="Extra no autorizado" value="1" detail="Se registró igual" warn />
      </div>
      <div className={compact ? "split-one" : "split-two even"}>
        <Card>
          <Label>Alertas de topes</Label>
          <Row label="Jorge Salas (ejemplo)" value="43 h 10 min de 46 h · cerca del tope semanal" warn />
          <Row label="Luis Mora (ejemplo)" value="3 h 30 min extra de 9 h" />
          <Row label="Marta Gil (ejemplo)" value="Ayer: 7 h ordinarias + 4 h extra (tope diario)" warn />
          <Row label="Aviso de fin de jornada" value="3 personas cerca de las 8 h" />
        </Card>
        <Card>
          <Label>Incidencias pendientes</Label>
          <Row label="Correcciones sin ambas firmas" value="2" />
          <Row label="Tiempo extra sin autorización previa" value="1 · horas reales registradas" warn />
          <Row label="Entrada sin salida" value="Diego Luna (ejemplo) · viernes" warn />
          <Row label="Desfase de reloj" value="Ninguno hoy" />
          <div className="actions">
            <button className="primary inline" type="button" onClick={() => onNavigate("exportar")}>
              Exportar para STPS
            </button>
            <button className="secondary inline" type="button" onClick={() => onNavigate("reglas")}>
              Ver reglas
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
