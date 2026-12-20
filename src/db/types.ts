import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type * as schema from "./schema";

/**
 * The Drizzle database type. Domain functions in src/lib take it as a
 * parameter, so the app (src/db) and scripts (seed) can share them.
 */
export type Database = PostgresJsDatabase<typeof schema>;
