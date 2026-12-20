import { hasRole, type Viewer } from "@/lib/roles";

/** Who may add departments and locations: the asset office, same as registration. */
export const LIST_MANAGER_ROLES = ["admin", "staff"] as const;

export function canManageLists(viewer: Viewer): boolean {
  return hasRole(viewer, LIST_MANAGER_ROLES);
}
