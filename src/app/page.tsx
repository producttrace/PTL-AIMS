import { Suspense } from "react";
import Link from "next/link";
import { Boxes, LogIn, LogOut, QrCode, ScanLine, ShieldCheck } from "lucide-react";
import { signOut } from "@/auth";
import { PtlMark } from "@/components/ptl-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { currentUser } from "@/lib/session";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-6 lg:px-8">
          <PtlMark withName />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 md:px-6 lg:px-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Asset Identification and Management</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Every asset gets a permanent Asset ID and a QR label. Scanning the label opens its
            digital profile, and everything that happens to it is kept in a history that cannot be
            rewritten.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Suspense fallback={<SessionCardSkeleton />}>
            <SessionCard />
          </Suspense>

          <Card className="rounded-xl shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-medium">
                <QrCode className="text-muted-foreground" /> Scan a label
              </CardTitle>
              <CardDescription>
                Any phone camera opens an asset&apos;s profile from its QR label. Signed-in staff can also scan in the
                app, or look an asset up by its ID.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="lg" className="h-11">
                <Link href="/scan">
                  <ScanLine /> Open the scanner
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

async function SessionCard() {
  const user = await currentUser();

  if (!user) {
    return (
      <Card className="rounded-xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-medium">Asset office sign-in</CardTitle>
          <CardDescription>Staff, technicians and admins sign in to manage assets.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg" className="h-11">
            <Link href="/sign-in">
              <LogIn /> Sign in
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-medium">
          <ShieldCheck className="text-state-good" /> Signed in
        </CardTitle>
        <CardDescription>
          {user.name} ({user.email})
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild size="lg" className="h-11">
            <Link href="/assets">
              <Boxes /> Open the asset register
            </Link>
          </Button>
          <Badge variant="neutral" className="capitalize">
            {user.role}
          </Badge>
        </div>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <Button type="submit" variant="outline" size="lg" className="h-11">
            <LogOut /> Sign out
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SessionCardSkeleton() {
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-64" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-11 w-28" />
      </CardContent>
    </Card>
  );
}
