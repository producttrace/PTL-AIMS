import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { hasRole, type Role, type Viewer } from "@/lib/roles";

/** The signed-in user, or null for a public viewer. Reads the session cookie. */
export async function currentUser() {
  // A session is per request: keep it out of the prerendered static shell.
  await connection();
  const session = await auth();
  return session?.user?.role ? session.user : null;
}

/** The viewer's role for role-based views. Signed-out viewers are "public". */
export async function currentViewer(): Promise<Viewer> {
  return (await currentUser())?.role ?? "public";
}

/**
 * Guard for pages, server actions and route handlers. Redirects to sign-in when
 * signed out, and throws when signed in with a role that is not allowed.
 */
export async function requireRole(allowed: readonly Role[]) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (!hasRole(user.role, allowed)) {
    throw new Error("You do not have permission to do this.");
  }
  return user;
}
