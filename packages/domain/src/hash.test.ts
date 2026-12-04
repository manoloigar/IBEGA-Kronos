import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { canonicalEvent, eventHash } from "./hash";

describe("hash del libro", () => {
  it("encadena el evento con SHA-256 del texto canónico", () => {
    const input = {
      relationId: "44444444-4444-4444-8444-444444444444",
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
});
