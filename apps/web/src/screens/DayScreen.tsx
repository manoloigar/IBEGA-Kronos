import { JornadaResumenDto, formatHoursMinutes } from "@kronos/domain";
import { useEffect, useState } from "react";
import { ApiError, fetchJornada } from "../api";
import { formatIsoDate, formatWhenShort, weekdayShort, zoneName } from "../format";
import { Card, Label, Row } from "../ui";

export function DayScreen({
  token,
  onLogout,
  compact,
}: {
  token: string;
  onLogout: () => void;
  compact: boolean;
}) {
  const [data, setData] = useState<JornadaResumenDto | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetchJornada(token)
      .then(setData)
      .catch((caught: unknown) => {
        if (caught instanceof ApiError && caught.status === 401) onLogout();
        else setError(caught instanceof Error ? caught.message : "No se pudo cargar el día.");
      });
  }, [token, onLogout]);

  if (error) return <p className="banner bad">{error}</p>;
  if (!data) return <p className="lede-left">Cargando tu día…</p>;

  const maxH = Math.max(10, data.rules.jornadaOrdinariaHoras + 2);
  const day = (
    <Card>
      <Label>{formatIsoDate(data.today.date)}</Label>
      <Row
        label="Entrada real"
        value={
          data.today.entrada
            ? `${formatWhenShort(data.today.entrada, data.timeZone)} ${zoneName(new Date(data.today.entrada), data.timeZone)}`
            : "Sin entrada"
        }
      />
      <Row
        label="Salida real"
        value={
          data.today.salida
            ? `${formatWhenShort(data.today.salida, data.timeZone)} ${zoneName(new Date(data.today.salida), data.timeZone)}`
            : data.today.open
              ? "Jornada abierta"
              : "Sin salida"
        }
      />
      <Row
        label="Descanso"
        value={
          data.today.descansoMs
            ? `${formatHoursMinutes(data.today.descansoMs)} registrados`
            : "Sin descanso registrado"
        }
      />
      <Row
        label="Desglose del día"
        value={`${formatHoursMinutes(data.today.ordinaryMs)} ordinarias + ${formatHoursMinutes(data.today.extraMs)} extra`}
      />
      <Row label="Total del día" value={formatHoursMinutes(data.today.workMs)} />
      <Row
        label="Jornada"
        value={`${data.journeyType} · tope diario total 12 h · reglas v${data.rules.version}`}
      />
    </Card>
  );

  const week = (
    <Card>
      <Label>
        Semana del {data.week.from} al {data.week.to}
      </Label>
      <div className="bars" role="img" aria-label="Horas ordinarias y extra de la semana">
        {data.week.days.map((item) => (
          <div key={item.date} className="bar-col">
            <div
              className="bar extra"
              style={{ height: `${(item.extraMs / (maxH * 3600000)) * 100}%` }}
            />
            <div
              className="bar ordinary"
              style={{ height: `${(item.ordinaryMs / (maxH * 3600000)) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div className="bar-labels">
        {data.week.days.map((item) => (
          <span key={item.date}>{weekdayShort(item.date)}</span>
        ))}
      </div>
      <div className="legend">
        <span>
          <i className="swatch ordinary" /> Ordinarias
        </span>
        <span>
          <i className="swatch extra" /> Extra
        </span>
      </div>
      <Row
        label="Acumulado semanal"
        value={`${formatHoursMinutes(data.week.ordinaryMs)} de ${data.rules.topeSemanalHoras} h`}
        warn={data.week.nearWeeklyCap || data.week.overWeeklyOrdinary}
      />
      <Row
        label="Extra semanal"
        value={`${formatHoursMinutes(data.week.extraMs)} de ${data.rules.extraSemanalHoras} h`}
        warn={data.week.overWeeklyExtra}
      />
      <Row
        label="Regla vigente"
        value={`${data.rules.topeSemanalHoras} h ordinarias · desde ${data.rules.vigenteDesde}`}
      />
    </Card>
  );

  return (
    <div className={compact ? "split-one" : "split-two even"}>
      {day}
      {week}
    </div>
  );
}
