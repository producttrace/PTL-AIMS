/**
 * Demo seed: one user per role, the built-in templates and a handful of demo
 * assets. Safe to run repeatedly:
 *   - users are upserted by email;
 *   - demo departments and locations are added if missing;
 *   - built-in templates are created once, and get a new version only when
 *     their shipped definition changes;
 *   - demo assets are registered only when the register is empty, so the first
 *     one is always AST-000001 (an HP laptop on the IT equipment template),
 *     and each gets a back-dated, hash-chained history so the demo tells a story.
 *
 *   pnpm db:seed           seed
 *   pnpm db:reset          wipe templates, lists, assets and history, then seed
 *
 * Passwords come from DEMO_PASSWORD (see .env.example). Never use it in production.
 */
import { existsSync } from "node:fs";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import type { Database } from "../src/db/types";
import { registerAsset } from "../src/lib/assets/store";
import type { RecordEventFormInput } from "../src/lib/history/events";
import { recordEvent, verifyChain } from "../src/lib/history/store";
import type { CoreFieldsInput } from "../src/lib/assets/core";
import { ensureListEntries, setLocationPinsByName } from "../src/lib/lists/store";
import { hashPassword } from "../src/lib/password";
import type { Role } from "../src/lib/roles";
import { BUILT_IN_TEMPLATES } from "../src/lib/templates/built-in";
import { createTemplate, saveTemplateVersion } from "../src/lib/templates/store";

if (existsSync(".env")) process.loadEnvFile(".env");

const { DATABASE_URL, DEMO_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is not set.");
if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 12) {
  throw new Error("Set DEMO_PASSWORD (at least 12 characters) to seed demo users.");
}
const RESET = process.argv.includes("--reset");

const DEMO_USERS: Array<{ email: string; name: string; role: Role }> = [
  { email: "admin@demo.ptl.test", name: "Amina Admin", role: "admin" },
  { email: "staff@demo.ptl.test", name: "Samuel Staff", role: "staff" },
  { email: "tech@demo.ptl.test", name: "Tabitha Technician", role: "technician" },
];

const DEMO_DEPARTMENTS = [
  "Administration",
  "Finance",
  "Field Operations",
  "Human Resources",
  "ICT",
  "Logistics",
  "Procurement",
  "Security",
  "Training",
];

const DEMO_LOCATIONS = [
  "Head Office, 3rd floor, Room 304",
  "Head Office, ground floor store",
  "Head Office, Boardroom B",
  "Head Office, reception",
  "Head Office car park",
  "Mombasa depot, store room",
  "Kisumu branch office",
  "Nakuru field office",
];

/** Map pins for the demo sites (WGS 84). Rooms in one building share the building's pin. */
const HEAD_OFFICE = { lat: -1.29853, lng: 36.8149 };
const DEMO_LOCATION_PINS: Record<string, { lat: number; lng: number }> = {
  "Head Office, 3rd floor, Room 304": HEAD_OFFICE,
  "Head Office, ground floor store": HEAD_OFFICE,
  "Head Office, Boardroom B": HEAD_OFFICE,
  "Head Office, reception": HEAD_OFFICE,
  "Head Office car park": { lat: -1.29889, lng: 36.81523 },
  "Mombasa depot, store room": { lat: -4.0486, lng: 39.6589 },
  "Kisumu branch office": { lat: -0.1021, lng: 34.7617 },
  "Nakuru field office": { lat: -0.2849, lng: 36.0711 },
};

/** Swaps a location id for its name, per event kind. */
type NamedLocation<E> = E extends { locationId: string } ? Omit<E, "locationId"> & { location: string } : E;

/** An event in a demo asset's past. Locations are named; the seed maps them to list ids. */
type DemoEvent = { at: string; by: Role; event: NamedLocation<RecordEventFormInput> };

/** Demo assets name their department and location; the seed maps them to list ids. */
type DemoAsset = {
  template: string;
  /** When it was registered (UTC), so its history reads like a real past. */
  registeredAt: string;
  core: Omit<CoreFieldsInput, "departmentId" | "homeLocationId"> & { department: string; homeLocation: string };
  values: Record<string, unknown>;
  history?: DemoEvent[];
};

const DEMO_ASSETS: DemoAsset[] = [
  {
    template: "it-equipment",
    registeredAt: "2025-03-17T06:15:00Z",
    core: {
      name: "HP EliteBook 840 G10",
      category: "IT equipment",
      condition: "new",
      status: "in_storage",
      department: "ICT",
      homeLocation: "Head Office, 3rd floor, Room 304",
      acquisitionDate: "2025-03-14",
    },
    values: {
      make: "HP",
      model: "EliteBook 840 G10",
      device_type: "Laptop",
      serial_number: "5CG3281KQZ",
      processor: "Intel Core i7-1355U",
      ram_gb: 16,
      storage_gb: 512,
      operating_system: "Windows 11 Pro",
      warranty_end: "2028-03-13",
      purchase_cost: 189500,
      supplier: "Mantra Computers Ltd",
    },
    // The demo story: issued, verified, damaged and repaired, seconded upcountry and back, verified again.
    history: [
      {
        at: "2025-03-18T07:30:00Z",
        by: "staff",
        event: { type: "assign", custodianName: "Grace Wanjiru", custodianContact: "+254 712 000 101", note: "Issued with charger and docking station." },
      },
      {
        at: "2025-09-24T08:05:00Z",
        by: "technician",
        event: {
          type: "verify",
          location: "Head Office, 3rd floor, Room 304",
          condition: "good",
          position: { lat: -1.298561, lng: 36.814874, accuracyM: 14, source: "device" },
          note: "Half-year verification.",
        },
      },
      {
        at: "2026-02-09T11:40:00Z",
        by: "technician",
        event: { type: "verify", location: "Head Office, 3rd floor, Room 304", condition: "poor", note: "Several keys not responding after a coffee spill." },
      },
      {
        at: "2026-02-12T13:20:00Z",
        by: "staff",
        event: {
          type: "maintain",
          kind: "repair",
          summary: "Keyboard and palm rest replaced after liquid damage.",
          performedBy: "Mantra Computers Ltd",
          cost: 8500,
          statusAfter: "active",
          conditionAfter: "good",
        },
      },
      {
        at: "2026-06-01T05:45:00Z",
        by: "staff",
        event: {
          type: "move",
          location: "Kisumu branch office",
          position: { lat: -0.102238, lng: 34.761534, accuracyM: 11, source: "device" },
          note: "Grace seconded to Kisumu for the Q3 rollout.",
        },
      },
      { at: "2026-09-15T14:10:00Z", by: "technician", event: { type: "move", location: "Head Office, 3rd floor, Room 304", note: "Back at Head Office after the rollout." } },
      {
        at: "2026-11-28T07:50:00Z",
        by: "technician",
        event: {
          type: "verify",
          location: "Head Office, 3rd floor, Room 304",
          condition: "good",
          position: { lat: -1.298547, lng: 36.814921, accuracyM: 9, source: "device" },
        },
      },
    ],
  },
  {
    template: "phone-tablet",
    registeredAt: "2026-09-03T08:00:00Z",
    core: {
      name: "Samsung Galaxy Tab A9+",
      category: "Phones and tablets",
      condition: "new",
      status: "active",
      department: "Field Operations",
      homeLocation: "Mombasa depot, store room",
      custodianName: "Brian Otieno",
      custodianContact: "+254 722 000 202",
      acquisitionDate: "2026-09-02",
    },
    values: {
      make: "Samsung",
      model: "Galaxy Tab A9+",
      device_type: "Tablet",
      imei: "356938035643809",
      storage_gb: 128,
      purchase_cost: 38999,
    },
    history: [
      {
        at: "2026-12-01T06:30:00Z",
        by: "technician",
        event: {
          type: "verify",
          location: "Mombasa depot, store room",
          condition: "new",
          position: { lat: -4.048712, lng: 39.658771, accuracyM: 7, source: "device" },
        },
      },
    ],
  },
  {
    template: "vehicle",
    registeredAt: "2023-07-03T07:00:00Z",
    core: {
      name: "Toyota Hilux double cab",
      category: "Vehicles",
      condition: "good",
      status: "active",
      department: "Logistics",
      homeLocation: "Head Office car park",
      custodianName: "Peter Kamau",
      custodianContact: "+254 733 000 303",
      acquisitionDate: "2023-06-30",
    },
    values: {
      make: "Toyota",
      model: "Hilux 2.4 GD-6",
      registration_number: "KDK 482B",
      chassis_number: "AHTKB3CD702654321",
      engine_number: "2GD-1234567",
      year: 2023,
      fuel_type: "Diesel",
      odometer_km: 48210,
      insurance_expiry: "2027-06-29",
      purchase_cost: 6450000,
    },
    history: [
      {
        at: "2026-10-14T09:00:00Z",
        by: "technician",
        event: {
          type: "maintain",
          kind: "service",
          summary: "50,000 km service: oil, filters and brake pads.",
          performedBy: "Toyota Kenya, Industrial Area",
          statusAfter: "active",
          conditionAfter: "good",
        },
      },
      {
        at: "2026-10-15T06:20:00Z",
        by: "technician",
        event: {
          type: "verify",
          location: "Head Office car park",
          condition: "good",
          // Bay 14: placed on the map by hand, then checked against the GPS.
          position: { lat: -1.298962, lng: 36.815318, source: "map" },
        },
      },
    ],
  },
  {
    template: "furniture",
    registeredAt: "2022-01-19T08:00:00Z",
    core: {
      name: "Ergonomic office chair",
      category: "Furniture",
      condition: "fair",
      status: "in_storage",
      department: "Administration",
      homeLocation: "Head Office, ground floor store",
      acquisitionDate: "2022-01-17",
    },
    values: { furniture_type: "Chair", material: "Mixed", colour: "Black", purchase_cost: 24500 },
  },
  {
    template: "general-equipment",
    registeredAt: "2024-05-06T08:00:00Z",
    core: {
      name: "Epson EB-X51 projector",
      category: "General equipment",
      condition: "good",
      status: "active",
      department: "Training",
      homeLocation: "Head Office, Boardroom B",
      custodianName: "Faith Njeri",
    },
    values: { make: "Epson", model: "EB-X51", serial_number: "X5LK2204118", requires_servicing: true },
    history: [
      {
        at: "2026-12-08T10:15:00Z",
        by: "technician",
        event: {
          type: "maintain",
          kind: "repair",
          summary: "Lamp failing; replacement lamp ordered.",
          statusAfter: "in_maintenance",
          conditionAfter: "fair",
        },
      },
    ],
  },
];

async function main() {
  const client = postgres(DATABASE_URL!, { max: 1, onnotice: () => {} });
  const db: Database = drizzle(client, { schema });
  try {
    if (RESET) await reset(db);
    const users = await seedUsers(db);
    const lists = await seedLists(db);
    const templateIds = await seedTemplates(db);
    await seedAssets(db, templateIds, lists, users);
  } finally {
    await client.end();
  }
}

/** Wipes templates, lists, assets and history and restarts Asset IDs at AST-000001. Demo only. */
async function reset(db: Database) {
  await db.transaction(async (tx) => {
    // The append-only guards are lifted for this transaction only.
    await tx.execute(sql`alter table asset_events disable trigger user`);
    await tx.execute(sql`alter table template_versions disable trigger user`);
    await tx.execute(sql`truncate asset_events, assets, template_versions, templates, departments, locations`);
    await tx.execute(sql`alter table asset_events enable trigger user`);
    await tx.execute(sql`alter table template_versions enable trigger user`);
    await tx.execute(sql`alter sequence asset_id_seq restart with 1`);
  });
  console.log("reset    templates, lists, assets and history cleared");
}

async function seedUsers(db: Database) {
  const ids = new Map<Role, string>();
  const passwordHash = await hashPassword(DEMO_PASSWORD!);
  for (const user of DEMO_USERS) {
    const [row] = await db
      .insert(schema.users)
      .values({ ...user, passwordHash })
      .onConflictDoUpdate({ target: schema.users.email, set: { name: user.name, role: user.role, passwordHash } })
      .returning({ id: schema.users.id });
    ids.set(user.role, row.id);
    console.log(`user     ${user.role.padEnd(10)} ${user.email}`);
  }
  return ids;
}

async function seedLists(db: Database) {
  const departments = await ensureListEntries(db, "department", DEMO_DEPARTMENTS);
  const locations = await ensureListEntries(db, "location", DEMO_LOCATIONS);
  await setLocationPinsByName(db, DEMO_LOCATION_PINS);
  console.log(`lists    ${departments.size} departments, ${locations.size} locations (${Object.keys(DEMO_LOCATION_PINS).length} pinned)`);
  return { departments, locations };
}

async function seedTemplates(db: Database) {
  const ids = new Map<string, { id: string; version: number }>();
  for (const { slug, ...content } of BUILT_IN_TEMPLATES) {
    const [existing] = await db.select().from(schema.templates).where(eq(schema.templates.slug, slug)).limit(1);
    if (!existing) {
      const created = await createTemplate(db, content, { actorId: null, isBuiltIn: true, slug });
      ids.set(slug, { id: created.id, version: 1 });
      console.log(`template ${content.name} (v1)`);
      continue;
    }
    const saved = await saveTemplateVersion(db, existing.id, content, { actorId: null, allowBuiltIn: true });
    ids.set(slug, { id: existing.id, version: saved.version });
    console.log(`template ${content.name} (v${saved.version}${saved.changed ? ", updated" : ""})`);
  }
  return ids;
}

async function seedAssets(
  db: Database,
  templateIds: Map<string, { id: string; version: number }>,
  lists: { departments: Map<string, string>; locations: Map<string, string> },
  users: Map<Role, string>,
) {
  const [{ n }] = await db.select({ n: count() }).from(schema.assets);
  if (n > 0) {
    console.log(`assets   ${n} already registered, demo assets skipped (use pnpm db:reset to start over)`);
    return;
  }
  const locationId = (name: string) => {
    const id = lists.locations.get(name);
    if (!id) throw new Error(`Demo location "${name}" is not seeded.`);
    return id;
  };
  for (const { template, registeredAt, core: { department, homeLocation, ...core }, values, history = [] } of DEMO_ASSETS) {
    const t = templateIds.get(template)!;
    const departmentId = lists.departments.get(department);
    if (!departmentId) throw new Error(`Demo asset "${core.name}" uses a department that is not seeded.`);
    const asset = { core: { ...core, departmentId, homeLocationId: locationId(homeLocation) }, values };
    const result = await registerAsset(db, { templateId: t.id, templateVersion: t.version, ...asset }, users.get("admin")!, {
      occurredAt: new Date(registeredAt),
    });
    if (!result.ok) throw new Error(`Demo asset "${asset.core.name}": ${result.error} ${JSON.stringify(result.fieldErrors)}`);

    // Events go through the same code path as the app, so they are chained and checked the same way.
    for (const { at, by, event } of history) {
      const input = "location" in event ? { ...event, locationId: locationId(event.location) } : event;
      const recorded = await recordEvent(db, result.assetId, input, { id: users.get(by)!, role: by }, { occurredAt: new Date(at) });
      if (!recorded.ok) throw new Error(`Demo event on ${result.assetId}: ${recorded.error} ${JSON.stringify(recorded.fieldErrors)}`);
    }
    const chain = await verifyChain(db, result.assetId);
    if (!chain.ok) throw new Error(`Demo history of ${result.assetId} does not verify: ${chain.reason}`);
    console.log(`asset    ${result.assetId} ${asset.core.name} (${chain.count} ${chain.count === 1 ? "event" : "events"}, chain intact)`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
