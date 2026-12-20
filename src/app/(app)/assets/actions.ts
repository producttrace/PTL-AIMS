"use server";

import { db } from "@/db";
import { ASSET_REGISTRAR_ROLES } from "@/lib/assets/permissions";
import { registerAsset, type RegisterAssetResult } from "@/lib/assets/store";
import { recordEvent, type RecordEventResult } from "@/lib/history/store";
import { ROLES } from "@/lib/roles";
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

/**
 * Records an event (verify, maintain, move, assign) on an asset. The actor and
 * role come from the session; recordEvent validates the input and checks that
 * the role may record this kind of event.
 */
export async function recordEventAction(assetId: string, input: unknown): Promise<RecordEventResult> {
  const user = await requireRole(ROLES);
  if (typeof assetId !== "string") return { ok: false, error: "That is not a valid Asset ID." };
  return recordEvent(db(), assetId, input, { id: user.id, role: user.role });
}
