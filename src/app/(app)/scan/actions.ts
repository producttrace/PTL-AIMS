"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { normalizeAssetIdInput } from "@/lib/asset-id";
import { assetExists } from "@/lib/assets/store";
import { ROLES } from "@/lib/roles";
import { assetScanPath } from "@/lib/scan-url";
import { requireRole } from "@/lib/session";

export type LookupState = { error?: string; value?: string };

const lookupSchema = z.object({ assetId: z.string().trim().min(1, "Enter an Asset ID").max(40, "That is too long for an Asset ID") });

/** Look an asset up by its ID (for a worn or missing label) and open its scan profile. */
export async function lookupAssetAction(_prev: LookupState, formData: FormData): Promise<LookupState> {
  await requireRole(ROLES);
  const value = String(formData.get("assetId") ?? "");
  const parsed = lookupSchema.safeParse({ assetId: value });
  if (!parsed.success) return { error: parsed.error.issues[0].message, value };

  const assetId = normalizeAssetIdInput(parsed.data.assetId);
  if (!assetId) return { error: "Asset IDs look like AST-000001.", value };
  if (!(await assetExists(db(), assetId))) return { error: `No asset has the ID ${assetId}.`, value };
  redirect(assetScanPath(assetId));
}
