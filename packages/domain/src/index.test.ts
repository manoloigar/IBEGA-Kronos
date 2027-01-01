import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  folioFromId,
  formatDuration,
  formatHoursMinutes,
  nextState,
  stateFromEvents,
  startOfZonedDay,
  summarizeCivilDay,
  summarizeShift,
  zonedDay,
} from "./index";

const HOUR = 60 * 60 * 1000;

describe("jornada", () => {
  it("separa ordinarias y extra sin recortar el total", () => {
    const summary = summarizeShift(
      [
        { type: "entrada", at: 0 },
        { type: "salida", at: 9 * HOUR },
      ],
      "diurna",
      false,
      9 * HOUR,
    );
    assert.equal(summary.workMs, 9 * HOUR);
    assert.equal(summary.ordinaryMs, 8 * HOUR);
    assert.equal(summary.extraMs, HOUR);
    assert.equal(summary.open, false);
  });

  it("nunca recorta el total real aunque se pase de 12 h", () => {
    const summary = summarizeShift(
      [
        { type: "entrada", at: 0 },
        { type: "salida", at: 13 * HOUR },
      ],
      "diurna",
      false,
      13 * HOUR,
    );
    assert.equal(summary.workMs, 13 * HOUR);
    assert.equal(summary.ordinaryMs, 8 * HOUR);
    assert.equal(summary.extraMs, 5 * HOUR);
  });

  it("descuenta el descanso solo cuando no es tiempo efectivo", () => {
    const events = [
      { type: "entrada" as const, at: 0 },
      { type: "descanso_inicio" as const, at: 5 * HOUR },
      { type: "descanso_fin" as const, at: 5.5 * HOUR },
      { type: "salida" as const, at: 9 * HOUR },
    ];
    const deducted = summarizeShift(events, "diurna", false, 9 * HOUR);
    const effective = summarizeShift(events, "diurna", true, 9 * HOUR);
    assert.equal(deducted.workMs, 8.5 * HOUR);
    assert.equal(deducted.extraMs, 0.5 * HOUR);
    assert.equal(effective.workMs, 9 * HOUR);
  });

  it("cuenta el turno abierto hasta el instante recibido", () => {
    const summary = summarizeShift(
      [{ type: "entrada", at: 0 }],
      "nocturna",
      false,
      7.5 * HOUR,
    );
    assert.equal(summary.open, true);
    assert.equal(summary.workMs, 7.5 * HOUR);
    assert.equal(summary.ordinaryMs, 7 * HOUR);
    assert.equal(summary.extraMs, 0.5 * HOUR);
  });

  it("rechaza una entrada cuando ya hay jornada abierta", () => {
    assert.equal(nextState("en_jornada", "entrada"), null);
    assert.throws(() => stateFromEvents(["entrada", "entrada"]));
  });

  it("formatea la duración hasta el segundo", () => {
    assert.equal(formatDuration(90_000), "0 h 01 min 30 s");
    assert.equal(formatDuration(8 * HOUR), "8 h 00 min 00 s");
  });

  it("no recorta los segundos al mostrar horas y minutos", () => {
    assert.equal(formatHoursMinutes(45_000), "45 s");
    assert.equal(formatHoursMinutes(8 * HOUR + 59_000), "8 h 00 min 59 s");
    assert.equal(formatHoursMinutes(90_000), "0 h 01 min 30 s");
    assert.equal(formatHoursMinutes(8 * HOUR), "8 h 00 min");
  });

  it("arma el folio con los primeros 8 hex del id", () => {
    assert.equal(
      folioFromId("1042abcd-1111-4111-8111-111111111111"),
      "EVT-1042ABCD",
    );
  });

  it("reparte un turno nocturno entre los dos días civiles sin perder tiempo", () => {
    const zone = "America/Mexico_City";
    const entrada = Date.parse("2027-01-02T04:00:00.000Z"); // 22:00 CST del 1 de enero
    const salida = Date.parse("2027-01-02T12:00:00.000Z"); // 06:00 CST del 2 de enero
    const events = [
      { type: "entrada" as const, at: entrada },
      { type: "salida" as const, at: salida },
    ];
    const first = summarizeCivilDay(events, "2027-01-01", zone, "nocturna", false, salida);
    const second = summarizeCivilDay(events, "2027-01-02", zone, "nocturna", false, salida);
    assert.equal(startOfZonedDay("2027-01-01", zone), Date.parse("2027-01-01T06:00:00.000Z"));
    assert.equal(first.workMs, 2 * HOUR);
    assert.equal(second.workMs, 6 * HOUR);
    assert.equal(first.workMs + second.workMs, 8 * HOUR);
    assert.equal(first.entradaAt, entrada);
    assert.equal(second.salidaAt, salida);
    assert.equal(first.open, false);
  });

  it("usa el día civil de la zona del centro de trabajo", () => {
    assert.equal(
      zonedDay("2026-12-03T06:30:00.000Z", "America/Mexico_City"),
      "2026-12-03",
    );
    assert.equal(
      zonedDay("2026-12-03T05:30:00.000Z", "America/Mexico_City"),
      "2026-12-02",
    );
  });
});
