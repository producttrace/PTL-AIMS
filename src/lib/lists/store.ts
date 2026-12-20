import { asc, eq, inArray, sql } from "drizzle-orm";
import { departments, locations } from "@/db/schema";
import type { Database } from "@/db/types";
import { addListEntrySchema, type ListKind } from "./kinds";

export { LIST_KINDS, LIST_LABELS, addListEntrySchema, type ListKind } from "./kinds";

/*
 * Managed lists that feed the register form's Department and Home location
 * dropdowns. Entries are added by admin and staff and never deleted, because
 * assets point at them. Names are unique, ignoring case.
 */

export type ListEntry = { id: string; name: string };

const tableFor = (kind: ListKind) => (kind === "department" ? departments : locations);

export async function listEntries(db: Database, kind: ListKind): Promise<ListEntry[]> {
  const t = tableFor(kind);
  return db.select({ id: t.id, name: t.name }).from(t).orderBy(asc(sql`lower(${t.name})`));
}

export type AddListEntryResult = { ok: true; entry: ListEntry } | { ok: false; error: string };

export async function addListEntry(db: Database, input: unknown, actorId: string | null): Promise<AddListEntryResult> {
  const parsed = addListEntrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the name" };
  const { kind, name } = parsed.data;
  const t = tableFor(kind);

  const [existing] = await db
    .select({ id: t.id, name: t.name })
    .from(t)
    .where(eq(sql`lower(${t.name})`, name.toLowerCase()))
    .limit(1);
  if (existing) return { ok: false, error: `“${existing.name}” is already on the list.` };

  const [entry] = await db
    .insert(t)
    .values({ name, createdById: actorId })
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
