import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ASSET_CONDITIONS, ASSET_STATUSES } from "../lib/assets/core";
import { EVENT_TYPES } from "../lib/history/event-types";
import { ROLES } from "../lib/roles";
import type { FieldDefinition, TemplateValues } from "../lib/templates/fields";

/*
 * Database triggers that keep history honest live in the custom migration
 * 0002_append_only_guards.sql: events and template versions reject UPDATE and
 * DELETE, and an asset's ID, number and template version can never change.
 */

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const userRole = pgEnum("user_role", ROLES);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: userRole("role").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
});

/* ---------- Managed lists ---------- */

/**
 * Departments and locations are picked from managed lists so names stay
 * consistent across assets, moves and reports. Names are unique ignoring case.
 */
export const departments = pgTable(
  "departments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("departments_name_lower_key").on(sql`lower(${t.name})`)],
);

export const locations = pgTable(
  "locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    /** Where the site is on the map (WGS 84). Optional; set by the asset office. */
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("locations_name_lower_key").on(sql`lower(${t.name})`),
    check("locations_coordinates_pair", sql`(${t.latitude} is null) = (${t.longitude} is null)`),
    check("locations_coordinates_range", sql`${t.latitude} between -90 and 90 and ${t.longitude} between -180 and 180`),
  ],
);

/* ---------- Templates ---------- */

/** A template's identity. Its content lives in versions; `currentVersion` is the latest. */
export const templates = pgTable("templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Stable key for built-in templates so the seed can find them again. */
  slug: text("slug").unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull(),
  isBuiltIn: boolean("is_built_in").notNull().default(false),
  currentVersion: integer("current_version").notNull().default(1),
  duplicatedFromId: uuid("duplicated_from_id").references((): AnyPgColumn => templates.id),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** An immutable snapshot of a template. Assets point at the version they were registered with. */
export const templateVersions = pgTable(
  "template_versions",
  {
    templateId: uuid("template_id")
      .notNull()
      .references(() => templates.id),
    version: integer("version").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull(),
    fields: jsonb("fields").$type<FieldDefinition[]>().notNull(),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.templateId, t.version] }), check("template_version_positive", sql`${t.version} >= 1`)],
);

/* ---------- Assets ---------- */

/** Source of permanent Asset ID numbers. Never reset outside the demo reset script. */
export const assetIdSequence = pgSequence("asset_id_seq", { startWith: 1, minValue: 1, increment: 1 });

export const assetCondition = pgEnum("asset_condition", ASSET_CONDITIONS);
export const assetStatus = pgEnum("asset_status", ASSET_STATUSES);

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Number drawn from asset_id_seq; `assetId` is its formatted form. */
    assetNumber: bigint("asset_number", { mode: "number" }).notNull().unique(),
    assetId: text("asset_id").notNull().unique(),
    templateId: uuid("template_id").notNull(),
    templateVersion: integer("template_version").notNull(),

    // Core fields, on every asset whatever its template.
    name: text("name").notNull(),
    category: text("category").notNull(),
    condition: assetCondition("condition").notNull(),
    status: assetStatus("status").notNull(),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => departments.id),
    homeLocationId: uuid("home_location_id")
      .notNull()
      .references(() => locations.id),
    currentLocationId: uuid("current_location_id")
      .notNull()
      .references(() => locations.id),
    custodianName: text("custodian_name"),
    custodianContact: text("custodian_contact"),
    acquisitionDate: date("acquisition_date", { mode: "string" }),

    /**
     * Last known position (WGS 84), from the latest register, verify or move
     * event that pinned one. Every change is an event, so the history holds
     * where it has been. Null when nobody has pinned it since it last moved.
     */
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    positionAccuracyM: real("position_accuracy_m"),
    positionSource: text("position_source"),
    positionRecordedAt: timestamp("position_recorded_at", { withTimezone: true }),

    /** Values for the template's fields, keyed by field key. Validated against the version's definition. */
    templateValues: jsonb("template_values").$type<TemplateValues>().notNull().default({}),

    registeredById: uuid("registered_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "assets_template_version_fk",
      columns: [t.templateId, t.templateVersion],
      foreignColumns: [templateVersions.templateId, templateVersions.version],
    }),
    check("asset_id_format", sql`${t.assetId} ~ '^AST-[0-9]{6,}$'`),
    check("assets_position_pair", sql`(${t.latitude} is null) = (${t.longitude} is null)`),
    check("assets_position_range", sql`${t.latitude} between -90 and 90 and ${t.longitude} between -180 and 180`),
    index("assets_template_idx").on(t.templateId),
  ],
);

/* ---------- History ---------- */

export const assetEventType = pgEnum("asset_event_type", EVENT_TYPES);

/**
 * Append-only, hash-chained history. One chain per asset, ordered by
 * `sequence`; hash = SHA-256(prevHash + canonical JSON of the event).
 */
export const assetEvents = pgTable(
  "asset_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.assetId),
    sequence: integer("sequence").notNull(),
    type: assetEventType("type").notNull(),
    payload: jsonb("payload").notNull(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id),
    occurredAt: timestamp("occurred_at", { withTimezone: true, precision: 3 }).notNull(),
    /** A correction is a new event pointing at the one it corrects. */
    correctsEventId: uuid("corrects_event_id").references((): AnyPgColumn => assetEvents.id),
    prevHash: text("prev_hash").notNull(),
    hash: text("hash").notNull().unique(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("asset_events_asset_sequence_key").on(t.assetId, t.sequence),
    check("asset_event_sequence_positive", sql`${t.sequence} >= 1`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Template = typeof templates.$inferSelect;
export type TemplateVersion = typeof templateVersions.$inferSelect;
export type Asset = typeof assets.$inferSelect;
export type AssetEvent = typeof assetEvents.$inferSelect;
export type Department = typeof departments.$inferSelect;
export type Location = typeof locations.$inferSelect;
