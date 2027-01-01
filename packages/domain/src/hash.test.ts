import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
  GENESIS_HASH,
  canonicalEvent,
  eventHash,
  verifyEventChain,
} from "./hash";

const relationId = "44444444-4444-4444-8444-444444444444";

function chained(
  type: string,
  eventId: string,
  prevHash: string,
  deviceTimeIso: string,
  serverTimeIso: string,
) {
  const input = {
    relationId,
    type,
    deviceTimeIso,
    serverTimeIso,
    eventId,
    prevHash,
  };
  return { ...input, hash: eventHash(input) };
}

describe("hash del libro", () => {
  it("encadena el evento con SHA-256 del texto canónico", () => {
    const input = {
      relationId,
      type: "entrada",
      deviceTimeIso: "2026-12-04T14:02:00.000Z",
      serverTimeIso: "2026-12-04T14:02:03.000Z",
      eventId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      prevHash: "GENESIS",
    };
    const canonical = canonicalEvent(input);
    assert.equal(
      canonical,
      "kronos-event-v1|44444444-4444-4444-8444-444444444444|entrada|2026-12-04T14:02:00.000Z|2026-12-04T14:02:03.000Z|aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa|GENESIS",
    );
    assert.equal(
      eventHash(input),
      createHash("sha256").update(canonical, "utf8").digest("hex"),
    );
  });

  it("verifica una cadena de entrada, descanso y salida", () => {
    const entrada = chained(
      "entrada",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      GENESIS_HASH,
      "2027-01-04T14:02:00.000Z",
      "2027-01-04T14:02:01.000Z",
    );
    const descanso = chained(
      "descanso_inicio",
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      entrada.hash,
      "2027-01-04T20:00:00.000Z",
      "2027-01-04T20:00:02.000Z",
    );
    const fin = chained(
      "descanso_fin",
      "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      descanso.hash,
      "2027-01-04T20:30:00.000Z",
      "2027-01-04T20:30:01.000Z",
    );
    const salida = chained(
      "salida",
      "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      fin.hash,
      "2027-01-05T00:47:00.000Z",
      "2027-01-05T00:47:03.000Z",
    );
    const check = verifyEventChain(relationId, [entrada, descanso, fin, salida]);
    assert.equal(check.intact, true);
    assert.equal(check.brokenAt, null);
  });

  it("detecta un evento alterado o un eslabón roto", () => {
    const entrada = chained(
      "entrada",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      GENESIS_HASH,
      "2027-01-04T14:02:00.000Z",
      "2027-01-04T14:02:01.000Z",
    );
    const salida = chained(
      "salida",
      "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      entrada.hash,
      "2027-01-05T00:47:00.000Z",
      "2027-01-05T00:47:03.000Z",
    );
    const tampered = { ...salida, type: "entrada" };
    const brokenType = verifyEventChain(relationId, [entrada, tampered]);
    assert.equal(brokenType.intact, false);
    assert.equal(brokenType.brokenAt, 1);

    const brokenPrev = verifyEventChain(relationId, [
      entrada,
      { ...salida, prevHash: GENESIS_HASH },
    ]);
    assert.equal(brokenPrev.intact, false);
    assert.match(brokenPrev.reason ?? "", /hash previo/);
  });
});
