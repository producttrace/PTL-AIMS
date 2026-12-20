import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PtlMark } from "@/components/ptl-mark";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <Link href="/" className="inline-flex">
          <PtlMark withName />
        </Link>
        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl font-semibold tracking-tight">Sign in</CardTitle>
            <CardDescription>Use your asset office account.</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<SignInForm callbackUrl="/assets" />}>
              <SignInFormWithReturn searchParams={searchParams} />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

/** Returns the user to where they came from (e.g. the scan page) after sign-in, same-site only. */
async function SignInFormWithReturn({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { callbackUrl } = await searchParams;
  return <SignInForm callbackUrl={safeCallbackPath(callbackUrl)} />;
}
