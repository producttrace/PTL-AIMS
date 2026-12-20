import { asc, desc, eq } from "drizzle-orm";
import { assetEvents, assets, locations, users } from "@/db/schema";
import type { Database } from "@/db/types";
import { parseAssetId } from "@/lib/asset-id";
import { positionColumns } from "@/lib/geo/columns";
import { getListEntry } from "@/lib/lists/store";
import type { Viewer } from "@/lib/roles";
import { computeEventHash, GENESIS_HASH, verifyEventChain, type ChainCheck, type StoredEvent } from "./hash-chain";
import { planEvent, recordEventInputSchema, type AssetState } from "./events";

/*
 * Appending to and reading an asset's hash-chained history (CLAUDE.md,
 * History). Callers check the session first; these functions enforce the
 * rules: input is validated here, the role decides which events are allowed,
 * and the event and the asset's new state are written in one transaction
 * while the asset row and its latest event are locked, so two writers can
 * never fork the chain.
 */

export type RecordEventResult =
  | { ok: true; sequence: number; hash: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export type RecordEventOptions = {
  /** Seed only: back-dates the event. Must not be earlier than the latest event. */
  occurredAt?: Date;
};

export async function recordEvent(
  db: Database,
  rawAssetId: string,
  input: unknown,
  actor: { id: string; role: Viewer },
  options: RecordEventOptions = {},
): Promise<RecordEventResult> {
  const assetId = parseAssetId(rawAssetId);
  if (!assetId) return { ok: false, error: "That is not a valid Asset ID." };

  const parsed = recordEventInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  // The location must be a real list entry; never trust the client's dropdown.
  const location = "locationId" in data ? await getListEntry(db, "location", data.locationId) : null;

  return db.transaction(async (tx) => {
    // Lock the asset row: every writer for this asset queues here.
    const [asset] = await tx
      .select({
        status: assets.status,
        condition: assets.condition,
        currentLocationId: assets.currentLocationId,
        currentLocationName: locations.name,
        custodianName: assets.custodianName,
        custodianContact: assets.custodianContact,
      })
      .from(assets)
      .innerJoin(locations, eq(locations.id, assets.currentLocationId))
      .where(eq(assets.assetId, assetId))
      .for("update", { of: assets })
      .limit(1);
    if (!asset) return { ok: false, error: `${assetId} is not registered.` };

    // And the head of its chain, which the new event links to.
    const [head] = await tx
      .select({ sequence: assetEvents.sequence, hash: assetEvents.hash, occurredAt: assetEvents.occurredAt })
      .from(assetEvents)
      .where(eq(assetEvents.assetId, assetId))
      .orderBy(desc(assetEvents.sequence))
      .limit(1)
      .for("update");

    const state: AssetState = {
      status: asset.status,
      condition: asset.condition,
      currentLocation: { id: asset.currentLocationId, name: asset.currentLocationName },
      custodianName: asset.custodianName,
      custodianContact: asset.custodianContact,
    };
    const plan = planEvent(state, data, { viewer: actor.role, location });
    if (!plan.ok) return plan;

    const occurredAt = options.occurredAt ?? new Date();
    if (head && occurredAt < head.occurredAt) {
      throw new Error(`An event for ${assetId} cannot be dated before the latest one (#${head.sequence}).`);
    }

    const prevHash = head?.hash ?? GENESIS_HASH;
    const event = {
      assetId,
      sequence: (head?.sequence ?? 0) + 1,
      type: data.type,
      // Round-trip through JSON so the hash covers exactly what jsonb stores (no undefined keys).
      payload: JSON.parse(JSON.stringify(plan.payload)) as unknown,
      actorId: actor.id,
      occurredAt,
    };
    const hash = computeEventHash(prevHash, event);
    await tx.insert(assetEvents).values({ ...event, prevHash, hash });

    // No state change without an event, and both land together or not at all.
    const { position, ...columns } = plan.update;
    await tx
      .update(assets)
      .set({ ...columns, ...(position !== undefined ? positionColumns(position, occurredAt) : {}), updatedAt: occurredAt })
      .where(eq(assets.assetId, assetId));

    return { ok: true, sequence: event.sequence, hash };
  });
}

/** A stored event with the name of the person who recorded it. Server only: payloads are unfiltered. */
export type HistoryEvent = StoredEvent & { id: string; actorName: string };

/** An asset's whole chain, oldest first. */
export async function getAssetEvents(db: Database, assetId: string): Promise<HistoryEvent[]> {
  return db
    .select({
      id: assetEvents.id,
      assetId: assetEvents.assetId,
      sequence: assetEvents.sequence,
      type: assetEvents.type,
      payload: assetEvents.payload,
      actorId: assetEvents.actorId,
      actorName: users.name,
      occurredAt: assetEvents.occurredAt,
      correctsEventId: assetEvents.correctsEventId,
      prevHash: assetEvents.prevHash,
      hash: assetEvents.hash,
    })
    .from(assetEvents)
    .innerJoin(users, eq(users.id, assetEvents.actorId))
    .where(eq(assetEvents.assetId, assetId))
    .orderBy(asc(assetEvents.sequence));
}

/** Re-reads an asset's history from the database and recomputes every hash. */
export async function verifyChain(db: Database, rawAssetId: string): Promise<ChainCheck> {
  const assetId = parseAssetId(rawAssetId);
  if (!assetId) throw new Error(`Not an Asset ID: ${rawAssetId}`);
  return verifyEventChain(await getAssetEvents(db, assetId));
}
