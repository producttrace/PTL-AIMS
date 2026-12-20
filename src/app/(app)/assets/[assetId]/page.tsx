import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CircleCheck, ClipboardPen, FileClock, LayoutTemplate, MapPin, Printer, QrCode, UserRound } from "lucide-react";
import { AssetHistory } from "@/components/asset/asset-history";
import { RecordEventActions } from "@/components/asset/record-event-actions";
import { Fact } from "@/components/asset/fact";
import { AssetMap } from "@/components/map/asset-map";
import { formatFieldValue } from "@/components/asset/field-value";
import { AssetStatusBadge } from "@/components/asset-status-badge";
import { CopyButton } from "@/components/copy-button";
import { VisibilityBadge } from "@/components/visibility-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { CONDITION_LABELS } from "@/lib/assets/core";
import { getAssetDetail } from "@/lib/assets/store";
import { toAssetView } from "@/lib/assets/view";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { verifyEventChain } from "@/lib/history/hash-chain";
import { canSeeCosts, recordableEventTypes } from "@/lib/history/events";
import { toEventViews } from "@/lib/history/view";
import { listEntries } from "@/lib/lists/store";
import { assetScanPath } from "@/lib/scan-url";
import { formatCalendarDate } from "@/lib/format";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/assets/[assetId]">): Promise<Metadata> {
  const { assetId } = await params;
  return { title: decodeURIComponent(assetId).toUpperCase() };
}

export default function AssetPage({ params, searchParams }: PageProps<"/assets/[assetId]">) {
  return (
    <>
      <Link href="/assets" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All assets
      </Link>
      <Suspense fallback={<AssetSkeleton />}>
        <AssetProfile params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AssetProfile({ params, searchParams }: PageProps<"/assets/[assetId]">) {
  const user = await requireRole(ROLES);
  const [{ assetId }, { registered }] = await Promise.all([params, searchParams]);
  const detail = await getAssetDetail(db(), decodeURIComponent(assetId));
  if (!detail) notFound();

  // Only what this viewer may see leaves the server.
  const view = toAssetView(detail.record, detail.fields, user.role);
  const justRegistered = registered === "1";
  // The chain is re-checked from the stored events on every load; payloads are filtered before they leave the server.
  const chain = verifyEventChain(detail.events);
  const events = toEventViews(detail.events, user.role);
  const recordTypes = recordableEventTypes(user.role);
  const locations = recordTypes.length ? await listEntries(db(), "location") : [];

  return (
    <div className="space-y-6">
      {justRegistered ? (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-state-good/30 bg-state-good/10 px-4 py-3 text-sm">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-state-good" aria-hidden />
          <p>
            <span className="font-medium">Asset registered.</span> {view.assetId} is now its permanent Asset ID. It will never
            change or be reused.{" "}
            {canRegisterAssets(user.role) ? (
              <Link href={`/print/labels?id=${view.assetId}`} className="font-medium underline underline-offset-4">
                Print its label
              </Link>
            ) : null}
          </p>
        </div>
      ) : null}

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 py-0.5 pr-0.5 pl-2.5">
            <span className="font-mono text-sm font-medium">{view.assetId}</span>
            <CopyButton value={view.assetId} label="Copy Asset ID" />
          </span>
          {justRegistered ? <Badge variant="highlight">New</Badge> : null}
          <AssetStatusBadge status={view.status} />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{view.name}</h1>
        <p className="text-sm text-muted-foreground">
          {view.category} · {CONDITION_LABELS[view.condition]} condition · {view.department}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {canRegisterAssets(user.role) ? (
            <Button asChild variant="outline" size="lg" className="h-11">
              <Link href={`/print/labels?id=${view.assetId}`}>
                <Printer /> Print label
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="outline" size="lg" className="h-11">
            <Link href={assetScanPath(view.assetId)}>
              <QrCode /> Open scan view
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="rounded-xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-medium">Key facts</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Fact label="Category">{view.category}</Fact>
                <Fact label="Condition">{CONDITION_LABELS[view.condition]}</Fact>
                <Fact label="Owning department" icon={Building2}>
                  {view.department}
                </Fact>
                {view.acquisitionDate !== undefined ? (
                  <Fact label="Acquired">{view.acquisitionDate ? formatCalendarDate(view.acquisitionDate) : null}</Fact>
                ) : null}
                {view.location ? (
                  <>
                    <Fact label="Home location" icon={MapPin}>
                      {view.location.home}
                    </Fact>
                    <Fact label="Current location" icon={MapPin}>
                      {view.location.current}
                    </Fact>
                  </>
                ) : null}
                {view.custodian ? (
                  <Fact label="Custodian" icon={UserRound}>
                    {view.custodian.name ? (
                      <>
                        {view.custodian.name}
                        {view.custodian.contact ? (
                          <span className="block text-xs text-muted-foreground">{view.custodian.contact}</span>
                        ) : null}
                      </>
                    ) : null}
                  </Fact>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          {view.location ? (
            <Card className="rounded-xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <MapPin className="size-4 text-muted-foreground" aria-hidden /> Where it is
                </CardTitle>
                <CardDescription>{view.location.current}. Technicians and the asset office only.</CardDescription>
              </CardHeader>
              <CardContent>
                {view.location.map ? (
                  <AssetMap map={view.location.map} locationName={view.location.current} />
                ) : (
                  <NoMapYet canPinSites={canRegisterAssets(user.role)} />
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card className="rounded-xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-medium">{detail.template.name} details</CardTitle>
              <CardDescription>
                Fields from the template this asset was registered on. Each shows who can see it on a scan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {view.fields.length ? (
                <dl className="divide-y divide-border">
                  {view.fields.map((field) => (
                    <div key={field.key} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:items-center sm:gap-4">
                      <dt className="text-sm text-muted-foreground">{field.label}</dt>
                      <dd className={cn("text-sm", field.value === null && "text-muted-foreground")}>{formatFieldValue(field)}</dd>
                      <dd className="sm:justify-self-end">
                        <VisibilityBadge visibility={field.visibility} short />
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">No template fields are visible to your role.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="rounded-xl shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-medium">
                <LayoutTemplate className="size-4 text-muted-foreground" aria-hidden /> Template
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Link href={`/templates/${detail.template.id}?version=${detail.template.version}`} className="font-medium underline-offset-4 hover:underline">
                {detail.template.name}
              </Link>
              <p className="text-xs text-muted-foreground">
                Version {detail.template.version}
                {detail.template.currentVersion > detail.template.version
                  ? ` (the template is now on version ${detail.template.currentVersion}; this asset keeps the fields it was registered with)`
                  : null}
              </p>
            </CardContent>
          </Card>

          {recordTypes.length ? (
            <Card className="rounded-xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <ClipboardPen className="size-4 text-muted-foreground" aria-hidden /> Record an event
                </CardTitle>
                <CardDescription>Each event is added to the history below and sealed.</CardDescription>
              </CardHeader>
              <CardContent>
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
                  canEnterCost={canSeeCosts(user.role)}
                  className="sm:grid sm:grid-cols-2 lg:grid-cols-1"
                />
              </CardContent>
            </Card>
          ) : null}

          {view.canSeeHistory ? (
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
      </div>
    </div>
  );
}

function NoMapYet({ canPinSites }: { canPinSites: boolean }) {
  return (
    <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
      Not on the map yet. Verify it with &ldquo;Use my location&rdquo; to pin its exact spot
      {canPinSites ? (
        <>
          , or{" "}
          <Link href="/lists" className="font-medium text-foreground underline underline-offset-4">
            pin its location
          </Link>{" "}
          on the list
        </>
      ) : null}
      .
    </p>
  );
}

function AssetSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}
