import { createHash } from "node:crypto";
import { canonicalJson } from "./canonical-json";
import type { EventType } from "./event-types";

/*
 * Hash chain for the append-only asset history (CLAUDE.md, History).
 *
 *   hash = SHA-256(prevHash + canonical JSON of the event fields)
 *
 * The chain is per asset and starts from GENESIS_HASH. Appending happens in
 * src/lib/history/store.ts under a row lock; verifyEventChain below
 * recomputes every hash so any edit to a past event is detected.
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

/** A stored event as read back from the database, with its seal. */
export type StoredEvent = HashedEventFields & { prevHash: string; hash: string };

export type ChainProblem = "sequence" | "link" | "contents";

export type ChainCheck =
  | { ok: true; count: number; headHash: string | null }
  | {
      ok: false;
      count: number;
      /** The first event that fails. */
      brokenAt: number;
      problem: ChainProblem;
      reason: string;
    };

/**
 * Recomputes the chain from the genesis value. Events must be in sequence
 * order. Checks, for each event: its number follows the one before (nothing
 * removed or inserted), its prevHash is the previous event's hash (nothing
 * reordered or spliced), and its hash matches its contents (nothing edited).
 */
export function verifyEventChain(events: readonly StoredEvent[]): ChainCheck {
  let prevHash = GENESIS_HASH;
  for (const [index, event] of events.entries()) {
    const expectedSequence = index + 1;
    const fail = (problem: ChainProblem, reason: string): ChainCheck => ({
      ok: false,
      count: events.length,
      brokenAt: event.sequence,
      problem,
      reason,
    });
    if (event.sequence !== expectedSequence) {
      return fail("sequence", `Expected event #${expectedSequence} but found #${event.sequence}: an event is missing or out of place.`);
    }
    if (event.prevHash !== prevHash) {
      return fail("link", `Event #${event.sequence} does not point at the event before it.`);
    }
    if (computeEventHash(prevHash, event) !== event.hash) {
      return fail("contents", `Event #${event.sequence} was changed after it was recorded: its contents no longer match its seal.`);
    }
    prevHash = event.hash;
  }
  return { ok: true, count: events.length, headHash: events.at(-1)?.hash ?? null };
}
