import { createHash } from "node:crypto";

export const GENESIS_HASH = "GENESIS";

export type CanonicalEvent = {
  relationId: string;
  type: string;
  deviceTimeIso: string;
  serverTimeIso: string;
  eventId: string;
  prevHash: string;
};

export type ChainedEvent = CanonicalEvent & {
  hash: string;
};

export function canonicalEvent(input: CanonicalEvent): string {
  return [
    "kronos-event-v1",
    input.relationId,
    input.type,
    input.deviceTimeIso,
    input.serverTimeIso,
    input.eventId,
    input.prevHash,
  ].join("|");
}

export function eventHash(input: CanonicalEvent): string {
  return createHash("sha256").update(canonicalEvent(input), "utf8").digest("hex");
}

export function agreementContentHash(version: string, text: string): string {
  return createHash("sha256").update(`${version}\n${text}`, "utf8").digest("hex");
}

export type ChainCheck = {
  intact: boolean;
  brokenAt: number | null;
  reason: string | null;
};

export function verifyEventChain(
  relationId: string,
  events: ChainedEvent[],
): ChainCheck {
  let prev = GENESIS_HASH;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (!event) {
      return { intact: false, brokenAt: index, reason: "Evento ausente." };
    }
    if (event.relationId !== relationId) {
      return {
        intact: false,
        brokenAt: index,
        reason: "El evento no pertenece a esta relación laboral.",
      };
    }
    if (event.prevHash !== prev) {
      return {
        intact: false,
        brokenAt: index,
        reason: "El hash previo no coincide con el eslabón anterior.",
      };
    }
    const expected = eventHash({
      relationId,
      type: event.type,
      deviceTimeIso: event.deviceTimeIso,
      serverTimeIso: event.serverTimeIso,
      eventId: event.eventId,
      prevHash: prev,
    });
    if (expected !== event.hash) {
      return {
        intact: false,
        brokenAt: index,
        reason: "El hash del evento no coincide con el contenido canónico.",
      };
    }
    prev = event.hash;
  }
  return { intact: true, brokenAt: null, reason: null };
}
