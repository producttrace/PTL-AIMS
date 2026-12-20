import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleAlert, Tags } from "lucide-react";
import { QrLabel } from "@/components/asset/qr-label";
import { EmptyState } from "@/components/empty-state";
import { NoAccess } from "@/components/no-access";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { ASSET_REGISTRAR_ROLES, canRegisterAssets } from "@/lib/assets/permissions";
import { serverEnv } from "@/lib/env";
import { getLabels, labelIdsSchema } from "@/lib/labels";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { cn } from "@/lib/utils";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Print labels", robots: { index: false, follow: false } };

/*
 * Print sheet for QR labels (DESIGN.md, QR label). Outside the app shell so
 * nothing but labels reaches the printer. Two layouts:
 *  - roll:  one 50 × 30 mm label per page, for a label printer;
 *  - sheet: labels in a grid on A4 with faint cut lines, for an office printer.
 */

const LAYOUTS = {
  roll: { name: "Label printer (50 × 30 mm)", pageCss: "@page { size: 50mm 30mm; margin: 0; }" },
  sheet: { name: "A4 sheet", pageCss: "@page { size: A4; margin: 10mm; }" },
} as const;
type Layout = keyof typeof LAYOUTS;

export default function PrintLabelsPage({ searchParams }: PageProps<"/print/labels">) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-64 rounded-xl" />}>
      <PrintSheet searchParams={searchParams} />
    </Suspense>
  );
}

async function PrintSheet({ searchParams }: Pick<PageProps<"/print/labels">, "searchParams">) {
  const user = await requireRole(ROLES);
  if (!canRegisterAssets(user.role)) {
    return (
      <main className="mx-auto w-full max-w-xl p-6">
        <NoAccess>Printing labels is for the asset office ({ASSET_REGISTRAR_ROLES.join(" and ")}).</NoAccess>
      </main>
    );
  }

  const params = await searchParams;
  const layout: Layout = params.layout === "roll" ? "roll" : "sheet";
  const parsed = labelIdsSchema.safeParse(params.id);
  const labels = parsed.success ? await getLabels(db(), serverEnv().APP_URL, parsed.data) : [];
  const missing = parsed.success ? parsed.data.filter((id) => !labels.some((l) => l.assetId === id)) : [];
  const idQuery = labels.map((l) => `id=${l.assetId}`).join("&");

  return (
    <>
      {/* Page size for the chosen layout. Plain CSS: no colours, only paper geometry. */}
      <style>{`${LAYOUTS[layout].pageCss}
@media print {
  html, body { background: var(--label-paper) !important; }
  .qr-label { break-inside: avoid; }
  [data-layout="roll"] .qr-label { break-after: page; }
}`}</style>

      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 md:px-6">
          <Button asChild variant="ghost" size="lg" className="h-11">
            <Link href="/labels">
              <ArrowLeft /> Back
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-medium">Print labels</h1>
            <p className="text-xs text-muted-foreground">
              Print at 100% scale (no &ldquo;fit to page&rdquo;) so the QR codes keep their size.
            </p>
          </div>
          <nav aria-label="Label layout" className="flex rounded-md border border-border p-0.5">
            {(Object.keys(LAYOUTS) as Layout[]).map((key) => (
              <Link
                key={key}
                href={`/print/labels?${idQuery}&layout=${key}`}
                aria-current={key === layout ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center rounded-sm px-3 text-sm text-muted-foreground hover:text-foreground",
                  key === layout && "bg-secondary font-medium text-foreground",
                )}
              >
                {LAYOUTS[key].name}
              </Link>
            ))}
          </nav>
          <PrintButton count={labels.length} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 md:px-6 print:m-0 print:max-w-none print:p-0">
        {!parsed.success ? (
          <Notice>{parsed.error.issues[0]?.message ?? "That list of assets could not be read."}</Notice>
        ) : null}
        {missing.length ? <Notice>No asset found for {missing.join(", ")}; left out.</Notice> : null}

        {labels.length ? (
          <div
            data-layout={layout}
            className={cn(
              "flex flex-wrap gap-4 print:gap-0",
              layout === "sheet" && "print:grid print:grid-cols-[repeat(3,50mm)] print:gap-x-[6mm] print:gap-y-[4mm]",
            )}
          >
            {labels.map((label) => (
              <QrLabel
                key={label.assetId}
                label={label}
                className={cn(
                  "rounded-sm shadow-sm ring-1 ring-border print:rounded-none print:shadow-none",
                  layout === "sheet" ? "print:ring-1 print:ring-brand-ink/15" : "print:ring-0",
                )}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Tags}
            action={
              <Button asChild variant="outline">
                <Link href="/labels">Choose assets</Link>
              </Button>
            }
          >
            No labels to print yet. Choose the assets to label first.
          </EmptyState>
        )}
      </main>
    </>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 rounded-xl border border-state-caution/30 bg-state-caution/10 px-4 py-3 text-sm print:hidden">
      <CircleAlert className="size-4 shrink-0 text-state-caution" aria-hidden /> {children}
    </p>
  );
}
