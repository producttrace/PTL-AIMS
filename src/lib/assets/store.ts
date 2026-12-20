import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { assetEvents, assets, departments, locations, templates, templateVersions } from "@/db/schema";
import type { Database } from "@/db/types";
import { formatAssetId, parseAssetId } from "@/lib/asset-id";
import { computeEventHash, GENESIS_HASH } from "@/lib/history/hash-chain";
import { getAssetEvents, type HistoryEvent } from "@/lib/history/store";
import { buildValuesSchema, compactValues, type FieldDefinition, type TemplateValues } from "@/lib/templates/fields";
import { positionColumns, positionFromColumns } from "@/lib/geo/columns";
import { positionSchema, type Coordinates, type Position } from "@/lib/geo/position";
import { getListEntry } from "@/lib/lists/store";
import { coreFieldsSchema, type CoreFields } from "./core";
import type { AssetRecord } from "./view";

/*
 * Asset persistence. Callers check the session and role first; these functions
 * enforce the data rules: the Asset ID comes from the database sequence inside
 * the creating transaction, template values are validated against the
 * template version on the server, and the asset is born with its first,
 * hash-chained "register" event.
 */

export const registerAssetSchema = z.object({
  templateId: z.uuid({ error: "Choose a template" }),
  /** The version the form was built from; registration fails if the template moved on. */
  templateVersion: z.number().int().positive(),
  core: coreFieldsSchema,
  values: z.record(z.string(), z.unknown()),
  /** Where exactly it is, from the device's GPS or a pin placed by hand. Optional. */
  position: positionSchema.optional(),
});

export type RegisterAssetInput = z.input<typeof registerAssetSchema>;

export type RegisterAssetResult =
  | { ok: true; assetId: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** The payload of a "register" event: everything the asset was created with. */
export type RegisterEventPayload = {
  templateId: string;
  templateVersion: number;
  templateName: string;
  /** Core fields as entered, plus the list names they pointed at, so history reads on its own. */
  core: CoreFields & { department: string; homeLocation: string };
  values: TemplateValues;
  position?: Position;
};

export async function registerAsset(
  db: Database,
  input: unknown,
  actorId: string,
  /** Seed only: back-dates the registration so demo history reads like a real past. */
  options: { occurredAt?: Date } = {},
): Promise<RegisterAssetResult> {
  const parsed = registerAssetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fieldErrors: flatten(parsed.error, "core") };
  const { templateId, templateVersion, core, position } = parsed.data;

  const [template] = await db.select().from(templates).where(eq(templates.id, templateId)).limit(1);
  if (!template) return { ok: false, error: "That template no longer exists." };
  if (template.currentVersion !== templateVersion) {
    return {
      ok: false,
      error: `“${template.name}” was updated to version ${template.currentVersion} while you were filling this in. Reload the form to use the latest fields.`,
    };
  }
  const [version] = await db
    .select()
    .from(templateVersions)
    .where(and(eq(templateVersions.templateId, templateId), eq(templateVersions.version, templateVersion)))
    .limit(1);
  if (!version) return { ok: false, error: "That template version no longer exists." };

  // Values are checked against the server's copy of the template, never the client's.
  const valuesResult = buildValuesSchema(version.fields).safeParse(parsed.data.values);
  if (!valuesResult.success) {
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: flatten(valuesResult.error, "values") };
  }
  const values = compactValues(valuesResult.data);

  // The ids must point at real list entries; never trust the client's dropdown.
  const [department, homeLocation] = await Promise.all([
    getListEntry(db, "department", core.departmentId),
    getListEntry(db, "location", core.homeLocationId),
  ]);
  if (!department || !homeLocation) {
    const fieldErrors: Record<string, string> = {};
    if (!department) fieldErrors["core.departmentId"] = "That department is no longer on the list. Choose another.";
    if (!homeLocation) fieldErrors["core.homeLocationId"] = "That location is no longer on the list. Choose another.";
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }

  const assetId = await db.transaction(async (tx) => {
    // Drawn inside the transaction. A rolled-back registration leaves a gap; numbers are never reused.
    const [{ n }] = await tx.execute<{ n: string }>(sql`select nextval('asset_id_seq') as n`);
    const assetNumber = Number(n);
    const assetId = formatAssetId(assetNumber);
    const occurredAt = options.occurredAt ?? new Date();

    await tx.insert(assets).values({
      assetNumber,
      assetId,
      templateId,
      templateVersion,
      name: core.name,
      category: core.category,
      condition: core.condition,
      status: core.status,
      departmentId: department.id,
      homeLocationId: homeLocation.id,
      currentLocationId: homeLocation.id,
      custodianName: core.custodianName ?? null,
      custodianContact: core.custodianContact ?? null,
      acquisitionDate: core.acquisitionDate ?? null,
      templateValues: values,
      ...(position ? positionColumns(position, occurredAt) : {}),
      registeredById: actorId,
      createdAt: occurredAt,
      updatedAt: occurredAt,
    });

    const payload: RegisterEventPayload = {
      templateId,
      templateVersion,
      templateName: version.name,
      core: { ...core, department: department.name, homeLocation: homeLocation.name },
      values,
      position,
    };
    const event = { assetId, sequence: 1, type: "register" as const, payload, actorId, occurredAt };
    await tx.insert(assetEvents).values({
      ...event,
      prevHash: GENESIS_HASH,
      hash: computeEventHash(GENESIS_HASH, event),
    });
    return assetId;
  });

  return { ok: true, assetId };
}

/** Turns Zod issues into "core.name" / "values.serial_number" keyed messages for the form. */
function flatten(error: z.ZodError, prefix: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.length ? issue.path.join(".") : "";
    const key = path.startsWith("core.") || path.startsWith("values.") ? path : [prefix, path].filter(Boolean).join(".");
    out[key] ??= issue.message;
  }
  return out;
}

export type AssetListItem = {
  assetId: string;
  name: string;
  category: string;
  status: AssetRecord["status"];
  condition: AssetRecord["condition"];
  department: string;
  templateName: string;
  createdAt: Date;
};

/** The asset register, newest first. `query` matches Asset ID, name, category or department. */
export async function listAssets(db: Database, query?: string): Promise<AssetListItem[]> {
  const q = query?.trim();
  const exactId = q ? parseAssetId(q) : null;
  const pattern = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;

  return db
    .select({
      assetId: assets.assetId,
      name: assets.name,
      category: assets.category,
      status: assets.status,
      condition: assets.condition,
      department: departments.name,
      templateName: templates.name,
      createdAt: assets.createdAt,
    })
    .from(assets)
    .innerJoin(templates, eq(templates.id, assets.templateId))
    .innerJoin(departments, eq(departments.id, assets.departmentId))
    .where(
      exactId
        ? eq(assets.assetId, exactId)
        : pattern
          ? or(
              ilike(assets.assetId, pattern),
              ilike(assets.name, pattern),
              ilike(assets.category, pattern),
              ilike(departments.name, pattern),
            )
          : undefined,
    )
    .orderBy(desc(assets.assetNumber))
    .limit(500);
}

export type AssetDetail = {
  record: AssetRecord;
  template: { id: string; name: string; version: number; currentVersion: number; isBuiltIn: boolean };
  fields: FieldDefinition[];
  /** Server only: payloads are unfiltered. */
  events: HistoryEvent[];
  /** For the record-event forms' defaults. */
  currentLocationId: string;
};

/** One asset with the template version it was registered on and its history. */
export async function getAssetDetail(db: Database, rawAssetId: string): Promise<AssetDetail | null> {
  const assetId = parseAssetId(rawAssetId);
  if (!assetId) return null;

  const homeLocation = alias(locations, "home_location");
  const currentLocation = alias(locations, "current_location");
  const [row] = await db
    .select({
      asset: assets,
      version: templateVersions,
      template: templates,
      department: departments.name,
      homeLocation: homeLocation.name,
      homeLat: homeLocation.latitude,
      homeLng: homeLocation.longitude,
      currentLocation: currentLocation.name,
      currentLat: currentLocation.latitude,
      currentLng: currentLocation.longitude,
    })
    .from(assets)
    .innerJoin(
      templateVersions,
      and(eq(templateVersions.templateId, assets.templateId), eq(templateVersions.version, assets.templateVersion)),
    )
    .innerJoin(templates, eq(templates.id, assets.templateId))
    .innerJoin(departments, eq(departments.id, assets.departmentId))
    .innerJoin(homeLocation, eq(homeLocation.id, assets.homeLocationId))
    .innerJoin(currentLocation, eq(currentLocation.id, assets.currentLocationId))
    .where(eq(assets.assetId, assetId))
    .limit(1);
  if (!row) return null;

  // The full chain, unfiltered: pages pass it through toEventViews and verifyEventChain, never to the browser.
  const events = await getAssetEvents(db, assetId);

  const { asset, version, template } = row;
  return {
    record: {
      assetId: asset.assetId,
      name: asset.name,
      category: asset.category,
      condition: asset.condition,
      status: asset.status,
      department: row.department,
      homeLocation: row.homeLocation,
      currentLocation: row.currentLocation,
      custodianName: asset.custodianName,
      custodianContact: asset.custodianContact,
      acquisitionDate: asset.acquisitionDate,
      templateValues: asset.templateValues,
      createdAt: asset.createdAt,
      lastVerifiedAt: lastVerifiedAt(events),
      position: positionFromColumns(asset),
      currentSite: siteCoordinates(row.currentLat, row.currentLng),
      homeSite: siteCoordinates(row.homeLat, row.homeLng),
    },
    template: {
      id: template.id,
      name: version.name,
      version: version.version,
      currentVersion: template.currentVersion,
      isBuiltIn: template.isBuiltIn,
    },
    fields: version.fields,
    events,
    currentLocationId: asset.currentLocationId,
  };
}

function siteCoordinates(lat: number | null, lng: number | null): Coordinates | null {
  return lat === null || lng === null ? null : { lat, lng };
}

/** The time of the latest "verify" event, or null if the asset was never verified. */
export function lastVerifiedAt(events: readonly { type: string; occurredAt: Date }[]): Date | null {
  let latest: Date | null = null;
  for (const event of events) {
    if (event.type === "verify" && (!latest || event.occurredAt > latest)) latest = event.occurredAt;
  }
  return latest;
}

/** True when an asset with this canonical Asset ID exists. */
export async function assetExists(db: Database, assetId: string): Promise<boolean> {
  const [row] = await db.select({ assetId: assets.assetId }).from(assets).where(eq(assets.assetId, assetId)).limit(1);
  return row !== undefined;
}
