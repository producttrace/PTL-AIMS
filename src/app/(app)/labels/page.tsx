import { Suspense } from "react";
import type { Metadata } from "next";
import Form from "next/form";
import { Search } from "lucide-react";
import { NoAccess } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { ASSET_REGISTRAR_ROLES, canRegisterAssets } from "@/lib/assets/permissions";
import { listAssets } from "@/lib/assets/store";
import { MAX_LABELS_PER_PRINT } from "@/lib/labels";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { LabelPicker } from "./label-picker";

export const metadata: Metadata = { title: "Print labels" };

export default function LabelsPage({ searchParams }: PageProps<"/labels">) {
  return (
    <>
      <PageHeader
        title="Print labels"
        description={`Choose the assets to label, then print. Each label is 50 × 30 mm and carries the asset's QR code, Asset ID and name. Up to ${MAX_LABELS_PER_PRINT} at a time.`}
      />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <Picker searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Picker({ searchParams }: Pick<PageProps<"/labels">, "searchParams">) {
  const user = await requireRole(ROLES);
  if (!canRegisterAssets(user.role)) {
    return <NoAccess>Printing labels is for the asset office ({ASSET_REGISTRAR_ROLES.join(" and ")}).</NoAccess>;
  }
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 100) : undefined;
  const assets = await listAssets(db(), query);

  return (
    <div className="space-y-4">
      <Form action="/labels" className="relative max-w-sm" role="search">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" type="search" defaultValue={query} placeholder="Filter by name, Asset ID or department" aria-label="Filter assets" className="h-11 pl-9" />
      </Form>
      <LabelPicker
        key={query ?? ""}
        assets={assets.map(({ assetId, name, department }) => ({ assetId, name, department }))}
        max={MAX_LABELS_PER_PRINT}
      />
    </div>
  );
}
