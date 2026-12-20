import { createHash } from "node:crypto";
import { canonicalJson } from "./canonical-json";
import type { EventType } from "./event-types";

/*
 * Hash chain for the append-only asset history (CLAUDE.md, History).
 *
 *   hash = SHA-256(prevHash + canonical JSON of the event fields)
 *
 * The chain is per asset and starts from GENESIS_HASH. This step writes the
 * first ("register") event of each asset; appending later events with a row
 * lock, and verifying the chain on the profile, come with event recording.
 */

export const GENESIS_HASH = "0".repeat(64);

export { EVENT_TYPES, type EventType } from "./event-types";

/** The fields covered by an event's hash. */
export type HashedEventFields = {
  assetId: string;
  sequence: number;
  type: EventType;
  payload: unknown;
  actorId: string;
  occurredAt: Date;
  correctsEventId?: string | null;
};

export function computeEventHash(prevHash: string, event: HashedEventFields): string {
  const fields = {
    assetId: event.assetId,
    sequence: event.sequence,
    type: event.type,
    payload: event.payload,
    actorId: event.actorId,
    occurredAt: event.occurredAt.toISOString(),
    correctsEventId: event.correctsEventId ?? null,
  };
  return createHash("sha256").update(prevHash + canonicalJson(fields)).digest("hex");
}

/** Short form for display: first 8 and last 4 characters (DESIGN.md, Typography). */
export function shortHash(hash: string): string {
  return hash.length <= 12 ? hash : `${hash.slice(0, 8)}…${hash.slice(-4)}`;
}
