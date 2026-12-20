"use server";

import { db } from "@/db";
import { ASSET_REGISTRAR_ROLES } from "@/lib/assets/permissions";
import { registerAsset, type RegisterAssetResult } from "@/lib/assets/store";
import { requireRole } from "@/lib/session";

/**
 * Registers an asset. The role comes from the session and the Asset ID from
 * the database; the client only supplies field values, which are validated
 * against the server's copy of the template.
 */
export async function registerAssetAction(input: unknown): Promise<RegisterAssetResult> {
  const user = await requireRole(ASSET_REGISTRAR_ROLES);
  return registerAsset(db(), input, user.id);
}
