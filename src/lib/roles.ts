import { z } from "zod";

/** The three MVP roles (CLAUDE.md, Stack). "public" is a signed-out viewer, not a stored role. */
export const ROLES = ["admin", "staff", "technician"] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

/** Who is looking at something: a signed-in role, or the public. */
export type Viewer = Role | "public";

/** True when the viewer is one of the allowed roles. Public viewers never match. */
export function hasRole(viewer: Viewer, allowed: readonly Role[]): boolean {
  return viewer !== "public" && allowed.includes(viewer);
}
