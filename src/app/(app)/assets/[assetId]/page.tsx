import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CircleCheck, FileClock, LayoutTemplate, MapPin, UserRound } from "lucide-react";
import { AssetStatusBadge } from "@/components/asset-status-badge";
import { CopyButton } from "@/components/copy-button";
import { LocalTime } from "@/components/local-time";
import { VisibilityBadge } from "@/components/visibility-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { CONDITION_LABELS } from "@/lib/assets/core";
import { getAssetDetail } from "@/lib/assets/store";
import { toAssetView, type AssetFieldView } from "@/lib/assets/view";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { shortHash } from "@/lib/history/hash-chain";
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

  return (
    <div className="space-y-6">
      {justRegistered ? (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-state-good/30 bg-state-good/10 px-4 py-3 text-sm">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-state-good" aria-hidden />
          <p>
            <span className="font-medium">Asset registered.</span> {view.assetId} is now its permanent Asset ID. It will never
            change or be reused.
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
                      <dd className={cn("text-sm", field.value === null && "text-muted-foreground")}>{formatValue(field)}</dd>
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

          {view.canSeeHistory ? (
            <Card className="rounded-xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <FileClock className="size-4 text-muted-foreground" aria-hidden /> History
                </CardTitle>
                <CardDescription>Append-only. Each entry is sealed with a hash of the one before it.</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="relative space-y-5 border-l border-border pl-5">
                  {detail.events.map((event) => (
                    <li key={event.id} className="relative">
                      <span className="absolute top-1 -left-[1.6rem] flex size-3 items-center justify-center rounded-full bg-brand-red ring-4 ring-card" aria-hidden />
                      <p className="text-sm font-medium capitalize">{event.type === "register" ? "Registered" : event.type}</p>
                      <p className="text-xs text-muted-foreground">
                        {event.actorName} · <LocalTime value={event.occurredAt.toISOString()} />
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground" title={event.hash}>
                        {shortHash(event.hash)}
                      </p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Fact({ label, icon: Icon, children }: { label: string; icon?: typeof MapPin; children: React.ReactNode }) {
  const empty = children === null || children === undefined || children === "";
  return (
    <div className="space-y-1">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
        {label}
      </dt>
      <dd className={cn("text-sm", empty && "text-muted-foreground")}>{empty ? "Not recorded" : children}</dd>
    </div>
  );
}

function formatValue(field: AssetFieldView): string {
  if (field.value === null) return "Not recorded";
  switch (field.type) {
    case "boolean":
      return field.value ? "Yes" : "No";
    case "number":
      return typeof field.value === "number" ? formatNumber(field.value) : String(field.value);
    case "date":
      return formatCalendarDate(String(field.value));
    default:
      return String(field.value);
  }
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
