/**
 * Shows that the history check catches tampering, without tampering for real.
 *
 *   pnpm demo:tamper              uses AST-000001
 *   pnpm demo:tamper AST-000003
 *
 * Everything happens inside one database transaction that is always rolled
 * back, so the stored history is never changed:
 *   1. check the asset's chain as stored (intact);
 *   2. play a database insider: lift the append-only guard and quietly edit a
 *      past event (inflate a repair bill, or rewrite a note), then check again;
 *   3. go further and re-seal the edited event with a fresh hash, then check;
 *   4. roll back and check once more: intact, as if nothing happened.
 *
 * Needs a database role that owns asset_events (true for the local dev
 * database). Demo only: never point it at production.
 */
import { existsSync } from "node:fs";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import type { Database } from "../src/db/types";
import { parseAssetId } from "../src/lib/asset-id";
import { computeEventHash, shortHash, type ChainCheck } from "../src/lib/history/hash-chain";
import { getAssetEvents, verifyChain } from "../src/lib/history/store";

if (existsSync(".env")) process.loadEnvFile(".env");
const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is not set.");

const assetId = parseAssetId(process.argv[2] ?? "AST-000001");
if (!assetId) throw new Error(`Not an Asset ID: ${process.argv[2]}`);

class RollBack extends Error {}

function report(step: string, check: ChainCheck) {
  const verdict = check.ok
    ? `CHAIN INTACT   ${check.count} events, latest seal ${check.headHash ? shortHash(check.headHash) : "none"}`
    : `CHAIN BROKEN   at event #${check.brokenAt} (${check.problem}): ${check.reason}`;
  console.log(`\n${step}\n  ${verdict}`);
}

async function main() {
  const client = postgres(DATABASE_URL!, { max: 1, onnotice: () => {} });
  const db: Database = drizzle(client, { schema });
  try {
    report(`1. ${assetId} as stored`, await verifyChain(db, assetId!));

    await db
      .transaction(async (tx) => {
        const t = tx as unknown as Database;
        const events = await getAssetEvents(t, assetId!);
        // Prefer a repair bill to inflate; otherwise rewrite the note on the second event.
        const target =
          events.find((e) => e.type === "maintain" && typeof (e.payload as { cost?: unknown }).cost === "number") ?? events[1] ?? events[0];
        if (!target) throw new Error(`${assetId} has no history to tamper with.`);
        const before = target.payload as Record<string, unknown>;
        const cost = typeof before.cost === "number" ? before.cost : null;
        const edited = cost !== null ? { ...before, cost: cost * 10 } : { ...before, note: "Edited quietly after the fact." };
        const what = cost !== null ? `repair cost ${cost} → ${cost * 10}` : "note rewritten";

        await tx.execute(sql`alter table asset_events disable trigger user`);
        await tx
          .update(schema.assetEvents)
          .set({ payload: edited })
          .where(and(eq(schema.assetEvents.assetId, assetId!), eq(schema.assetEvents.sequence, target.sequence)));
        report(`2. Insider edits event #${target.sequence} (${target.type}): ${what}`, await verifyChain(t, assetId!));

        const resealed = computeEventHash(target.prevHash, { ...target, payload: edited });
        await tx
          .update(schema.assetEvents)
          .set({ hash: resealed })
          .where(and(eq(schema.assetEvents.assetId, assetId!), eq(schema.assetEvents.sequence, target.sequence)));
        report(`3. Insider also re-seals event #${target.sequence} with a fresh hash`, await verifyChain(t, assetId!));

        throw new RollBack();
      })
      .catch((error) => {
        if (!(error instanceof RollBack)) throw error;
      });

    report("4. After rolling the experiment back", await verifyChain(db, assetId!));
    console.log("\nNothing was changed: the experiment ran in a transaction that was rolled back.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
