import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { departments, locations } from "@/db/schema";
import type { Database } from "@/db/types";
import { coordinatesSchema, type Coordinates } from "@/lib/geo/position";
import { z } from "zod";
import { addListEntrySchema, type ListKind } from "./kinds";

export { LIST_KINDS, LIST_LABELS, addListEntrySchema, type ListKind } from "./kinds";

/*
 * Managed lists that feed the register form's Department and Home location
 * dropdowns. Entries are added by admin and staff and never deleted, because
 * assets point at them. Names are unique, ignoring case.
 */

export type ListEntry = {
  id: string;
  name: string;
  /** Locations only: the site's map pin, when the asset office has set one. */
  coordinates?: Coordinates | null;
};

const tableFor = (kind: ListKind) => (kind === "department" ? departments : locations);

export async function listEntries(db: Database, kind: ListKind): Promise<ListEntry[]> {
  if (kind === "location") {
    const rows = await db
      .select({ id: locations.id, name: locations.name, lat: locations.latitude, lng: locations.longitude })
      .from(locations)
      .orderBy(asc(sql`lower(${locations.name})`));
    return rows.map(({ id, name, lat, lng }) => ({ id, name, coordinates: lat === null || lng === null ? null : { lat, lng } }));
  }
  const t = tableFor(kind);
  return db.select({ id: t.id, name: t.name }).from(t).orderBy(asc(sql`lower(${t.name})`));
}

export const setLocationPinSchema = z.object({
  id: z.uuid(),
  /** Null removes the pin. */
  coordinates: coordinatesSchema.nullable(),
});

export type SetLocationPinResult = { ok: true } | { ok: false; error: string };

/**
 * Sets or clears a location's map pin. A list entry's pin is reference data,
 * not asset history, so it can be corrected; assets' own pins live in events.
 */
export async function setLocationPin(db: Database, input: unknown): Promise<SetLocationPinResult> {
  const parsed = setLocationPinSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Those coordinates are not valid." };
  const { id, coordinates } = parsed.data;
  const [row] = await db
    .update(locations)
    .set({ latitude: coordinates?.lat ?? null, longitude: coordinates?.lng ?? null })
    .where(eq(locations.id, id))
    .returning({ id: locations.id });
  return row ? { ok: true } : { ok: false, error: "That location is no longer on the list." };
}

/** Pins named locations that have no pin yet (seed), so a re-seed never undoes the asset office's pins. Names match ignoring case. */
export async function setLocationPinsByName(db: Database, pins: Record<string, Coordinates>): Promise<void> {
  for (const [name, { lat, lng }] of Object.entries(pins)) {
    await db
      .update(locations)
      .set({ latitude: lat, longitude: lng })
      .where(and(eq(sql`lower(${locations.name})`, name.toLowerCase()), isNull(locations.latitude)));
  }
}

export type AddListEntryResult = { ok: true; entry: ListEntry } | { ok: false; error: string };

export async function addListEntry(db: Database, input: unknown, actorId: string | null): Promise<AddListEntryResult> {
  const parsed = addListEntrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the name" };
  const { kind, name, coordinates } = parsed.data;
  const t = tableFor(kind);

  const [existing] = await db
    .select({ id: t.id, name: t.name })
    .from(t)
    .where(eq(sql`lower(${t.name})`, name.toLowerCase()))
    .limit(1);
  if (existing) return { ok: false, error: `“${existing.name}” is already on the list.` };

  const pin = kind === "location" && coordinates ? { latitude: coordinates.lat, longitude: coordinates.lng } : {};
  const [entry] = await db
    .insert(t)
    .values({ name, createdById: actorId, ...pin })
    .onConflictDoNothing()
    .returning({ id: t.id, name: t.name });
  if (!entry) return { ok: false, error: `“${name}” is already on the list.` };
  return { ok: true, entry };
}

/** Adds any names that are missing (case-insensitive) and returns name → id for all of them. */
export async function ensureListEntries(db: Database, kind: ListKind, names: string[]): Promise<Map<string, string>> {
  const t = tableFor(kind);
  const wanted = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
  if (wanted.length) {
    await db
      .insert(t)
      .values(wanted.map((name) => ({ name })))
      .onConflictDoNothing();
  }
  const rows = await db
    .select({ id: t.id, name: t.name })
    .from(t)
    .where(inArray(sql`lower(${t.name})`, wanted.map((n) => n.toLowerCase())));
  const byLower = new Map(rows.map((r) => [r.name.toLowerCase(), r.id]));
  return new Map(wanted.map((n) => [n, byLower.get(n.toLowerCase())!]));
}

/** Looks up one entry by id, or null when it does not exist. */
export async function getListEntry(db: Database, kind: ListKind, id: string): Promise<ListEntry | null> {
  const t = tableFor(kind);
  const [row] = await db.select({ id: t.id, name: t.name }).from(t).where(eq(t.id, id)).limit(1);
  return row ?? null;
}
