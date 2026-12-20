import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TemplateIcon } from "@/components/template-icon";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { NoAccess } from "@/components/no-access";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { listTemplates, type TemplateSummary } from "@/lib/templates/store";

export const metadata: Metadata = { title: "Register an asset" };

export default function RegisterPickTemplatePage() {
  return (
    <>
      <PageHeader
        eyebrow="Register an asset · Step 1 of 2"
        title="What are you registering?"
        description="Pick a template. It decides which details you'll be asked for. Every asset also gets the core details: name, category, condition, status, department, location and custodian."
      />
      <Suspense fallback={<GridSkeleton />}>
        <TemplateChoices />
      </Suspense>
    </>
  );
}

async function TemplateChoices() {
  const user = await requireRole(ROLES);
  if (!canRegisterAssets(user.role)) return <NoAccess>Registering assets is done by the asset office (staff and admins).</NoAccess>;
  const all = await listTemplates(db());
  const builtIn = all.filter((t) => t.isBuiltIn);
  const custom = all.filter((t) => !t.isBuiltIn);

  return (
    <div className="space-y-8">
      <section className="space-y-3" aria-labelledby="built-in-heading">
        <h2 id="built-in-heading" className="text-sm font-medium text-muted-foreground">
          Built-in templates
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {builtIn.map((t) => (
            <Choice key={t.id} template={t} />
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="custom-heading">
        <h2 id="custom-heading" className="text-sm font-medium text-muted-foreground">
          Your templates
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {custom.map((t) => (
            <Choice key={t.id} template={t} />
          ))}
          <Link
            href="/templates/new"
            className="group flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-muted">
              <Plus className="size-4" aria-hidden />
            </span>
            Design a new template
          </Link>
        </div>
      </section>
    </div>
  );
}

function Choice({ template }: { template: TemplateSummary }) {
  return (
    <Link
      href={`/assets/new/${template.id}`}
      className="group flex min-h-32 flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <TemplateIcon slug={template.slug} />
        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
      </div>
      <div className="space-y-1">
        <p className="text-base font-medium">{template.name}</p>
        <p className="line-clamp-2 text-sm text-muted-foreground">{template.description || template.category}</p>
      </div>
      <div className="mt-auto flex flex-wrap gap-1.5">
        <Badge variant="neutral">{template.fieldCount} fields</Badge>
        {!template.isBuiltIn ? <Badge variant="outline">v{template.currentVersion}</Badge> : null}
      </div>
    </Link>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-36 rounded-xl" />
      ))}
    </div>
  );
}

