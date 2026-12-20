import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { serverEnv } from "@/lib/env";
import * as schema from "./schema";

/*
 * Server-only database client. Never import this from a client component.
 * Created lazily (so builds don't need a database) and reused across hot reloads.
 */

function createDb() {
  const client = postgres(serverEnv().DATABASE_URL, { max: 10 });
  return drizzle(client, { schema });
}

type Db = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as { ptlDb?: Db };

export function db(): Db {
  globalForDb.ptlDb ??= createDb();
  return globalForDb.ptlDb;
}

export { schema };
