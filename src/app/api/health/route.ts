import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Railway health check: the app is up and can reach Postgres. */
export async function GET() {
  await connection();
  try {
    await db().execute(sql`select 1`);
    return Response.json({ ok: true, db: "up" });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}
