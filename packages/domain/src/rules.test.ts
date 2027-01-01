import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canPublishRules,
  classifyDay,
  defaultLegalVersions,
  legalPayloadForYear,
  parseRulePayload,
  rulesInForce,
  summarizeWeek,
} from "./rules";
import type { LftRuleVersion } from "./rules";

const HOUR = 60 * 60 * 1000;

function versions(): LftRuleVersion[] {
  return defaultLegalVersions().map((item, index) => ({
    ...item,
    id: `rule-${index + 1}`,
    publishedAt: `${item.vigenteDesde}T00:00:00.000Z`,
  }));
}

describe("reglas LFT con vigencia", () => {
  it("usa 48 h semanales en 2026 y 46 h desde el 1 de enero de 2027", () => {
    const published = versions();
    const late2026 = rulesInForce(published, "2026-12-31");
    const newYear = rulesInForce(published, "2027-01-01");
    assert.equal(late2026?.payload.topeSemanalHoras, 48);
    assert.equal(late2026?.payload.extraSemanalHoras, 9);
    assert.equal(newYear?.payload.topeSemanalHoras, 46);
    assert.equal(newYear?.payload.extraSemanalHoras, 9);
    assert.equal(newYear?.vigenteDesde, "2027-01-01");
  });

  it("baja el tope ordinario hacia 40 h en 2030 y sube el extra a 12 h", () => {
    assert.equal(legalPayloadForYear(2028).topeSemanalHoras, 44);
    assert.equal(legalPayloadForYear(2028).extraSemanalHoras, 10);
    assert.equal(legalPayloadForYear(2029).topeSemanalHoras, 42);
    assert.equal(legalPayloadForYear(2030).topeSemanalHoras, 40);
    assert.equal(legalPayloadForYear(2030).extraSemanalHoras, 12);
  });

  it("elige la versión publicada más reciente que ya está vigente", () => {
    const published = versions();
    published.push({
      id: "rule-custom",
      version: 6,
      vigenteDesde: "2027-06-01",
      origen: "Ajuste interno de ejemplo",
      publishedAt: "2027-05-15T00:00:00.000Z",
      payload: { ...legalPayloadForYear(2027), topeSemanalHoras: 45 },
    });
    assert.equal(rulesInForce(published, "2027-05-31")?.payload.topeSemanalHoras, 46);
    assert.equal(rulesInForce(published, "2027-06-01")?.payload.topeSemanalHoras, 45);
  });

  it("nunca recorta las horas reales al clasificar el día", () => {
    const rules = legalPayloadForYear(2027);
    const day = classifyDay(11 * HOUR, "diurna", rules);
    assert.equal(day.workMs, 11 * HOUR);
    assert.equal(day.ordinaryMs, 8 * HOUR);
    assert.equal(day.extraMs, 3 * HOUR);
    assert.equal(day.overDailyTotal, false);
    const overflow = classifyDay(13 * HOUR, "diurna", rules);
    assert.equal(overflow.workMs, 13 * HOUR);
    assert.equal(overflow.overDailyTotal, true);
    assert.equal(overflow.extraOverDailyCapMs, 1 * HOUR);
  });

  it("cuenta como extra lo que pasa del tope semanal aunque cada día sea ordinario", () => {
    const rules = legalPayloadForYear(2027);
    const week = summarizeWeek(
      Array.from({ length: 6 }, (_, index) => ({
        date: `2027-01-0${4 + index}`,
        workMs: 8 * HOUR,
        journey: "diurna" as const,
      })),
      rules,
    );
    assert.equal(week.workMs, 48 * HOUR);
    assert.equal(week.ordinaryMs, 46 * HOUR);
    assert.equal(week.extraMs, 2 * HOUR);
    assert.equal(week.overWeeklyOrdinary, true);
    assert.equal(week.days.every((day) => day.extraMs === 0), true);

    const mixed = summarizeWeek(
      Array.from({ length: 6 }, (_, index) => ({
        date: `2027-01-0${4 + index}`,
        workMs: 9 * HOUR,
        journey: "diurna" as const,
      })),
      rules,
    );
    assert.equal(mixed.workMs, 54 * HOUR);
    assert.equal(mixed.ordinaryMs, 46 * HOUR);
    assert.equal(mixed.extraMs, 8 * HOUR);
  });

  it("rechaza topes imposibles y acepta la versión legal", () => {
    const legal = legalPayloadForYear(2027);
    assert.equal(parseRulePayload(legal)?.topeSemanalHoras, 46);
    assert.equal(parseRulePayload({ ...legal, topeSemanalHoras: -1 }), null);
    assert.equal(parseRulePayload({ ...legal, topeSemanalHoras: 0 }), null);
    assert.equal(parseRulePayload({ ...legal, extraSemanalHoras: Number.NaN }), null);
    assert.equal(parseRulePayload({ ...legal, descansoMinutos: 10 }), null);
    assert.equal(canPublishRules("trabajadora"), false);
    assert.equal(canPublishRules("supervisor"), false);
    assert.equal(canPublishRules("rh"), true);
  });

  it("alerta al 90 % del tope semanal vigente y no oculta el extra", () => {
    const rules = legalPayloadForYear(2027);
    const week = summarizeWeek(
      [
        { date: "2027-01-04", workMs: 9 * HOUR, journey: "diurna" },
        { date: "2027-01-05", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-06", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-07", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-08", workMs: 9 * HOUR, journey: "diurna" },
      ],
      rules,
    );
    assert.equal(week.workMs, 42 * HOUR);
    assert.equal(week.ordinaryMs, 40 * HOUR);
    assert.equal(week.extraMs, 2 * HOUR);
    assert.equal(week.weeklyOrdinaryCapMs, 46 * HOUR);
    assert.equal(week.nearWeeklyCap, false);

    const near = summarizeWeek(
      [
        { date: "2027-01-04", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-05", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-06", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-07", workMs: 8 * HOUR, journey: "diurna" },
        { date: "2027-01-08", workMs: 10 * HOUR, journey: "diurna" },
      ],
      rules,
    );
    assert.equal(near.ordinaryMs, 40 * HOUR);
    assert.equal(near.extraMs, 2 * HOUR);
    const closer = summarizeWeek(
      Array.from({ length: 6 }, (_, index) => ({
        date: `2027-01-0${4 + index}`,
        workMs: 7 * HOUR,
        journey: "diurna" as const,
      })),
      rules,
    );
    assert.equal(closer.ordinaryMs, 42 * HOUR);
    assert.equal(closer.nearWeeklyCap, true);
  });
});
