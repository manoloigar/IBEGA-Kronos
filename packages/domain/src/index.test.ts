import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  folioFromId,
  formatDuration,
  nextState,
  stateFromEvents,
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

  it("arma el folio con los primeros 8 hex del id", () => {
    assert.equal(
      folioFromId("1042abcd-1111-4111-8111-111111111111"),
      "EVT-1042ABCD",
    );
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
