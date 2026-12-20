import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Boxes,
  Building2,
  FileClock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  Printer,
  ScanLine,
  ShieldQuestion,
  UserRound,
} from "lucide-react";
import { AssetHistory } from "@/components/asset/asset-history";
import { RecordEventActions } from "@/components/asset/record-event-actions";
import { Fact } from "@/components/asset/fact";
import { AssetMap } from "@/components/map/asset-map";
import { formatFieldValue } from "@/components/asset/field-value";
import { AssetStatusBadge } from "@/components/asset-status-badge";
import { LocalTime } from "@/components/local-time";
import { PtlMark } from "@/components/ptl-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { parseAssetId } from "@/lib/asset-id";
import { CONDITION_LABELS } from "@/lib/assets/core";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { getAssetDetail } from "@/lib/assets/store";
import { toAssetView, type AssetView } from "@/lib/assets/view";
import { serverEnv } from "@/lib/env";
import { verifyEventChain } from "@/lib/history/hash-chain";
import { canSeeCosts, recordableEventTypes } from "@/lib/history/events";
import { toEventViews } from "@/lib/history/view";
import { listEntries } from "@/lib/lists/store";
import { currentUser } from "@/lib/session";
import { assetScanPath } from "@/lib/scan-url";

/*
 * The page a QR label opens (CLAUDE.md, Privacy; DESIGN.md, Scan profile).
 * One column, no sidebar, no theme toggle. What it shows depends on who is
 * looking, and the filtering happens here on the server through toAssetView:
 * fields a viewer may not see are never sent to the browser.
 */

export async function generateMetadata({ params }: PageProps<"/a/[assetId]">): Promise<Metadata> {
  const { assetId } = await params;
  // The title names only the Asset ID; scan pages stay out of search engines.
  return { title: parseAssetId(decodeURIComponent(assetId)) ?? "Asset", robots: { index: false, follow: false } };
}

export default function ScanProfilePage({ params }: PageProps<"/a/[assetId]">) {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 space-y-6 px-4 py-6 md:py-10">
      <Link href="/" className="inline-flex rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <PtlMark withName />
      </Link>
      <Suspense fallback={<ScanSkeleton />}>
        <ScanProfile params={params} />
      </Suspense>
    </main>
  );
}

async function ScanProfile({ params }: Pick<PageProps<"/a/[assetId]">, "params">) {
  const [{ assetId }, user] = await Promise.all([params, currentUser()]);
  const detail = await getAssetDetail(db(), decodeURIComponent(assetId));
  if (!detail) notFound();

  const viewer = user?.role ?? "public";
  // Only what this viewer may see leaves the server.
  const view = toAssetView(detail.record, detail.fields, viewer);
  const signedIn = viewer !== "public";
  // Public viewers get no events and no chain details, only the "last verified" date above.
  const events = toEventViews(detail.events, viewer);
  const chain = view.canSeeHistory ? verifyEventChain(detail.events) : null;
  const recordTypes = recordableEventTypes(viewer);
  const locations = recordTypes.length ? await listEntries(db(), "location") : [];

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-sm font-medium">{view.assetId}</span>
          <AssetStatusBadge status={view.status} />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{view.name}</h1>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Building2 className="size-4 shrink-0" aria-hidden /> {view.department}
        </p>
        {user ? (
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Viewing as {user.name}
            <Badge variant="neutral" className="capitalize">
              {user.role}
            </Badge>
          </p>
        ) : null}
      </header>

      <Card className="rounded-xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-medium">Key facts</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
            <Fact label="Category">{view.category}</Fact>
            <Fact label="Condition">{CONDITION_LABELS[view.condition]}</Fact>
            <Fact label="Last verified" icon={BadgeCheck}>
              {view.lastVerifiedAt ? <LocalTime value={view.lastVerifiedAt.toISOString()} format="date" /> : "Not yet verified"}
            </Fact>
            {view.fields.map((field) => (
              <Fact key={field.key} label={field.label}>
                {field.value === null ? null : formatFieldValue(field)}
              </Fact>
            ))}
          </dl>
        </CardContent>
      </Card>

      {signedIn ? <WhereAndWho view={view} /> : <PublicActions assetId={view.assetId} />}

      {user && recordTypes.length ? (
        <section aria-labelledby="record-heading" className="space-y-2">
          <h2 id="record-heading" className="text-sm font-medium">
            Record what you see
          </h2>
          <RecordEventActions
            assetId={view.assetId}
            types={recordTypes}
            locations={locations}
            defaults={{
              condition: view.condition,
              status: view.status,
              currentLocationId: detail.currentLocationId,
              custodianName: view.custodian?.name ?? null,
              custodianContact: view.custodian?.contact ?? null,
              mapPoint: view.location?.map?.point ?? null,
            }}
            canEnterCost={canSeeCosts(viewer)}
            side="bottom"
          />
        </section>
      ) : null}

      {user ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="outline" size="lg" className="h-11 flex-1">
            <Link href="/scan">
              <ScanLine /> Scan another
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-11 flex-1">
            <Link href={`/assets/${view.assetId}`}>
              <Boxes /> Open in asset register
            </Link>
          </Button>
          {canRegisterAssets(user.role) ? (
            <Button asChild variant="outline" size="lg" className="h-11 flex-1">
              <Link href={`/print/labels?id=${view.assetId}`}>
                <Printer /> Print label
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {view.canSeeHistory && chain ? (
        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <FileClock className="size-4 text-muted-foreground" aria-hidden /> History
            </CardTitle>
            <CardDescription>Append-only. Each entry is sealed with a hash of the one before it.</CardDescription>
          </CardHeader>
          <CardContent>
            <AssetHistory events={events} chain={chain} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

/** Location, custodian and the template fields beyond the public ones. Signed-in viewers only. */
function WhereAndWho({ view }: { view: AssetView }) {
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-medium">Location and custodian</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          {view.location ? (
            <>
              <Fact label="Current location" icon={MapPin}>
                {view.location.current}
              </Fact>
              <Fact label="Home location" icon={MapPin}>
                {view.location.home}
              </Fact>
            </>
          ) : null}
          {view.custodian ? (
            <div className="col-span-2">
              <Fact label="Custodian" icon={UserRound}>
                {view.custodian.name ? (
                  <>
                    {view.custodian.name}
                    {view.custodian.contact ? <span className="block text-xs text-muted-foreground">{view.custodian.contact}</span> : null}
                  </>
                ) : null}
              </Fact>
            </div>
          ) : null}
        </dl>
        {view.location?.map ? <AssetMap map={view.location.map} locationName={view.location.current} className="mt-5" /> : null}
      </CardContent>
    </Card>
  );
}

/** What a member of the public can do: report the asset as found, or sign in for more. */
function PublicActions({ assetId }: { assetId: string }) {
  const { ASSET_OFFICE_EMAIL: email, ASSET_OFFICE_PHONE: phone } = serverEnv();
  const subject = encodeURIComponent(`Found asset ${assetId}`);
  const body = encodeURIComponent(`I found the asset labelled ${assetId}.\n\nWhere I found it:\nHow to reach me:\n`);

  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-medium">
          <ShieldQuestion className="size-4 text-muted-foreground" aria-hidden /> Found this item?
        </CardTitle>
        <CardDescription>
          {email || phone
            ? "Let the asset office know and they will arrange to collect it."
            : "Please hand it to the owning department's asset office, quoting the Asset ID above."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {email ? (
          <Button asChild variant="brand" size="lg" className="h-11 flex-1">
            <a href={`mailto:${email}?subject=${subject}&body=${body}`}>
              <Mail /> Report found
            </a>
          </Button>
        ) : null}
        {phone ? (
          <Button asChild variant="outline" size="lg" className="h-11 flex-1">
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
              <Phone /> Call {phone}
            </a>
          </Button>
        ) : null}
        <Button asChild variant={email || phone ? "ghost" : "outline"} size="lg" className="h-11 flex-1">
          <Link href={`/sign-in?callbackUrl=${encodeURIComponent(assetScanPath(assetId))}`}>
            <LogIn /> Staff? Sign in for more
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function ScanSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-56 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}
