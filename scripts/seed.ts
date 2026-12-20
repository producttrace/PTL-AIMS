/**
 * Demo seed: one user per role, the built-in templates and a handful of demo
 * assets. Safe to run repeatedly:
 *   - users are upserted by email;
 *   - demo departments and locations are added if missing;
 *   - built-in templates are created once, and get a new version only when
 *     their shipped definition changes;
 *   - demo assets are registered only when the register is empty, so the first
 *     one is always AST-000001 (an HP laptop on the IT equipment template).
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
import type { CoreFieldsInput } from "../src/lib/assets/core";
import { ensureListEntries } from "../src/lib/lists/store";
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

/** Demo assets name their department and location; the seed maps them to list ids. */
type DemoAsset = {
  template: string;
  core: Omit<CoreFieldsInput, "departmentId" | "homeLocationId"> & { department: string; homeLocation: string };
  values: Record<string, unknown>;
};

const DEMO_ASSETS: DemoAsset[] = [
  {
    template: "it-equipment",
    core: {
      name: "HP EliteBook 840 G10",
      category: "IT equipment",
      condition: "good",
      status: "active",
      department: "ICT",
      homeLocation: "Head Office, 3rd floor, Room 304",
      custodianName: "Grace Wanjiru",
      custodianContact: "+254 712 000 101",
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
  },
  {
    template: "phone-tablet",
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
  },
  {
    template: "vehicle",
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
  },
  {
    template: "furniture",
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
    core: {
      name: "Epson EB-X51 projector",
      category: "General equipment",
      condition: "good",
      status: "in_maintenance",
      department: "Training",
      homeLocation: "Head Office, Boardroom B",
      custodianName: "Faith Njeri",
    },
    values: { make: "Epson", model: "EB-X51", serial_number: "X5LK2204118", requires_servicing: true },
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
    await seedAssets(db, templateIds, lists, users.get("admin")!);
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
  console.log(`lists    ${departments.size} departments, ${locations.size} locations`);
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
  actorId: string,
) {
  const [{ n }] = await db.select({ n: count() }).from(schema.assets);
  if (n > 0) {
    console.log(`assets   ${n} already registered, demo assets skipped (use pnpm db:reset to start over)`);
    return;
  }
  for (const { template, core: { department, homeLocation, ...core }, values } of DEMO_ASSETS) {
    const t = templateIds.get(template)!;
    const departmentId = lists.departments.get(department);
    const homeLocationId = lists.locations.get(homeLocation);
    if (!departmentId || !homeLocationId) throw new Error(`Demo asset "${core.name}" uses a department or location that is not seeded.`);
    const asset = { core: { ...core, departmentId, homeLocationId }, values };
    const result = await registerAsset(db, { templateId: t.id, templateVersion: t.version, ...asset }, actorId);
    if (!result.ok) throw new Error(`Demo asset "${asset.core.name}": ${result.error} ${JSON.stringify(result.fieldErrors)}`);
    console.log(`asset    ${result.assetId} ${asset.core.name}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
