import { hasRole, type Viewer } from "@/lib/roles";

/** Registering assets is for the asset office: admin and staff. Technicians view and (later) record events. */
export const ASSET_REGISTRAR_ROLES = ["admin", "staff"] as const;

export function canRegisterAssets(viewer: Viewer): boolean {
  return hasRole(viewer, ASSET_REGISTRAR_ROLES);
}
