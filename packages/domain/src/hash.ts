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
