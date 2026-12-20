"use server";

import { AuthError } from "next-auth";
import { signIn, signInSchema } from "@/auth";
import { safeCallbackPath } from "@/lib/safe-redirect";

export type SignInState = { error?: string; email?: string };

export async function signInAction(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: "Enter a valid email and password.", email };

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: safeCallbackPath(formData.get("callbackUrl")) });
    return {};
  } catch (error) {
    // signIn redirects on success by throwing; only auth failures are handled here.
    if (error instanceof AuthError) return { error: "That email and password don't match.", email };
    throw error;
  }
}
