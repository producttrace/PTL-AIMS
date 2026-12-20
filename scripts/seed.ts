/**
 * Demo seed: one user per role. Safe to run repeatedly (upserts by email).
 * Built-in templates and demo assets are added here with the asset features.
 *
 *   pnpm db:seed
 *
 * Passwords come from DEMO_PASSWORD (see .env.example). Never use it in production.
 */
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { hashPassword } from "../src/lib/password";
import type { Role } from "../src/lib/roles";
import * as schema from "../src/db/schema";

if (existsSync(".env")) process.loadEnvFile(".env");

const { DATABASE_URL, DEMO_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is not set.");
if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 12) {
  throw new Error("Set DEMO_PASSWORD (at least 12 characters) to seed demo users.");
}

const DEMO_USERS: Array<{ email: string; name: string; role: Role }> = [
  { email: "admin@demo.ptl.test", name: "Amina Admin", role: "admin" },
  { email: "staff@demo.ptl.test", name: "Samuel Staff", role: "staff" },
  { email: "tech@demo.ptl.test", name: "Tabitha Technician", role: "technician" },
];

async function main() {
  const client = postgres(DATABASE_URL!, { max: 1 });
  const db = drizzle(client, { schema });
  try {
    for (const user of DEMO_USERS) {
      const passwordHash = await hashPassword(DEMO_PASSWORD!);
      await db
        .insert(schema.users)
        .values({ ...user, passwordHash })
        .onConflictDoUpdate({
          target: schema.users.email,
          set: { name: user.name, role: user.role, passwordHash },
        });
      console.log(`seeded ${user.role.padEnd(10)} ${user.email}`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
