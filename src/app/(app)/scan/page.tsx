import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { AssetLookupForm } from "./asset-lookup-form";
import { QrScanner } from "./qr-scanner";

export const metadata: Metadata = { title: "Scan" };

/** In-app scanner (DESIGN.md, Scanner screen): camera view, plus look-up by Asset ID. */
export default function ScanPage() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader title="Scan an asset" description="Point the camera at an asset's QR label, or type its Asset ID." />
      <Suspense fallback={<Skeleton className="aspect-square w-full rounded-xl" />}>
        <SignedInScanner />
      </Suspense>
    </div>
  );
}

async function SignedInScanner() {
  await requireRole(ROLES);
  return (
    <>
      <QrScanner />
      <AssetLookupForm />
    </>
  );
}
