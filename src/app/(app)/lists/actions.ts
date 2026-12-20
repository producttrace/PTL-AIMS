"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { LIST_MANAGER_ROLES } from "@/lib/lists/permissions";
import { addListEntry, setLocationPin, type AddListEntryResult, type SetLocationPinResult } from "@/lib/lists/store";
import { requireRole } from "@/lib/session";

/** Adds a department or location. Only admin and staff may manage the lists. */
export async function addListEntryAction(input: unknown): Promise<AddListEntryResult> {
  const user = await requireRole(LIST_MANAGER_ROLES);
  const result = await addListEntry(db(), input, user.id);
  if (result.ok) revalidatePath("/lists");
  return result;
}

/** Sets or clears a location's map pin. Only admin and staff may manage the lists. */
export async function setLocationPinAction(input: unknown): Promise<SetLocationPinResult> {
  await requireRole(LIST_MANAGER_ROLES);
  const result = await setLocationPin(db(), input);
  if (result.ok) revalidatePath("/lists");
  return result;
}
