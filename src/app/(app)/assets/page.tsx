import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, PlusCircle, Printer, SearchX } from "lucide-react";
import { AssetStatusBadge } from "@/components/asset-status-badge";
import { EmptyState } from "@/components/empty-state";
import { LocalTime } from "@/components/local-time";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/db";
import { CONDITION_LABELS } from "@/lib/assets/core";
import { listAssets } from "@/lib/assets/store";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { canRegisterAssets } from "@/lib/assets/permissions";

export const metadata: Metadata = { title: "Assets" };

export default function AssetsPage({ searchParams }: PageProps<"/assets">) {
  return (
    <>
      <PageHeader
        title="Assets"
        description="Every registered asset and its permanent Asset ID. Search by name, Asset ID, category or department."
        actions={
          <Suspense fallback={<Skeleton className="h-10 w-36" />}>
            <RegisterButton />
          </Suspense>
        }
      />
      <Suspense fallback={<TableSkeleton />}>
        <AssetTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RegisterButton() {
  const user = await requireRole(ROLES);
  if (!canRegisterAssets(user.role)) return null;
  return (
    <>
      <Button asChild variant="outline" size="lg" className="h-10">
        <Link href="/labels">
          <Printer /> Print labels
        </Link>
      </Button>
      <Button asChild variant="brand" size="lg" className="h-10">
        <Link href="/assets/new">
          <PlusCircle /> Register asset
        </Link>
      </Button>
    </>
  );
}

async function AssetTable({ searchParams }: Pick<PageProps<"/assets">, "searchParams">) {
  const user = await requireRole(ROLES);
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 100) : undefined;
  const assets = await listAssets(db(), query);

  if (assets.length === 0) {
    return query ? (
      <EmptyState
        icon={SearchX}
        action={
          <Button asChild variant="outline">
            <Link href="/assets">Clear search</Link>
          </Button>
        }
      >
        No assets match “{query}”.
      </EmptyState>
    ) : (
      <EmptyState
        icon={Boxes}
        action={
          canRegisterAssets(user.role) ? (
            <Button asChild variant="brand">
              <Link href="/assets/new">
                <PlusCircle /> Register the first asset
              </Link>
            </Button>
          ) : null
        }
      >
        No assets have been registered yet.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {query ? (
          <>
            {assets.length} {assets.length === 1 ? "asset matches" : "assets match"} “{query}” ·{" "}
            <Link href="/assets" className="underline underline-offset-4 hover:text-foreground">
              clear
            </Link>
          </>
        ) : (
          <>
            {assets.length} {assets.length === 1 ? "asset" : "assets"}
          </>
        )}
      </p>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-32 pl-4">Asset ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="hidden lg:table-cell">Category</TableHead>
              <TableHead className="hidden xl:table-cell">Department</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden pr-4 text-right sm:table-cell">Registered</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.map((asset) => (
              <TableRow key={asset.assetId} className="relative">
                <TableCell className="pl-4 font-mono text-sm">
                  <Link
                    href={`/assets/${asset.assetId}`}
                    className="outline-none after:absolute after:inset-0 focus-visible:underline"
                  >
                    {asset.assetId}
                  </Link>
                </TableCell>
                <TableCell>
                  <div className="font-medium">{asset.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {asset.templateName} · {CONDITION_LABELS[asset.condition]} condition
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">{asset.category}</TableCell>
                <TableCell className="hidden xl:table-cell">{asset.department}</TableCell>
                <TableCell>
                  <AssetStatusBadge status={asset.status} />
                </TableCell>
                <TableCell className="hidden pr-4 text-right text-xs text-muted-foreground sm:table-cell">
                  <LocalTime value={asset.createdAt.toISOString()} format="date" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-20" />
      <div className="space-y-px overflow-hidden rounded-xl border border-border">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-none" />
        ))}
      </div>
    </div>
  );
}
