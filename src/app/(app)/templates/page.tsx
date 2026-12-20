import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Copy, LayoutTemplate, Lock, Pencil, Plus, PlusCircle } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { TemplateIcon } from "@/components/template-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { ROLES, type Role } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { listTemplates, type TemplateSummary } from "@/lib/templates/store";
import { canEditTemplate, canManageTemplates } from "@/lib/templates/versioning";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Asset templates"
        description="Templates decide which details are collected for each kind of asset. Use a built-in one as it is, duplicate one to adapt it, or design your own. Edits create a new version; assets keep the version they were registered with."
        actions={
          <Suspense fallback={<Skeleton className="h-10 w-36" />}>
            <NewTemplateButton />
          </Suspense>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <TemplateLists />
      </Suspense>
    </>
  );
}

async function NewTemplateButton() {
  const user = await requireRole(ROLES);
  if (!canManageTemplates(user.role)) return null;
  return (
    <Button asChild size="lg" className="h-10">
      <Link href="/templates/new">
        <Plus /> New template
      </Link>
    </Button>
  );
}

async function TemplateLists() {
  const user = await requireRole(ROLES);
  const all = await listTemplates(db());
  const builtIn = all.filter((t) => t.isBuiltIn);
  const custom = all.filter((t) => !t.isBuiltIn);

  return (
    <div className="space-y-8">
      <section className="space-y-3" aria-labelledby="built-in-heading">
        <div className="flex items-center gap-2">
          <h2 id="built-in-heading" className="text-base font-medium">
            Built-in
          </h2>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3" aria-hidden /> Duplicate to change
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {builtIn.map((t) => (
            <TemplateCard key={t.id} template={t} role={user.role} />
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="custom-heading">
        <h2 id="custom-heading" className="text-base font-medium">
          Your templates
        </h2>
        {custom.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {custom.map((t) => (
              <TemplateCard key={t.id} template={t} role={user.role} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={LayoutTemplate}
            action={
              canManageTemplates(user.role) ? (
                <Button asChild variant="outline">
                  <Link href="/templates/new">
                    <Plus /> Design a template
                  </Link>
                </Button>
              ) : null
            }
          >
            No custom templates yet. Duplicate a built-in one above, or design your own from scratch.
          </EmptyState>
        )}
      </section>
    </div>
  );
}

function TemplateCard({ template, role }: { template: TemplateSummary; role: Role }) {
  return (
    <article className="relative flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-foreground/20">
      <div className="flex items-start gap-3">
        <TemplateIcon slug={template.slug} />
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-base font-medium">
            <Link href={`/templates/${template.id}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">
              {template.name}
            </Link>
          </h3>
          <p className="line-clamp-2 text-sm text-muted-foreground">{template.description || template.category}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {template.isBuiltIn ? <Badge variant="outline">Built-in</Badge> : <Badge variant="outline">Version {template.currentVersion}</Badge>}
        <Badge variant="neutral">{template.fieldCount} fields</Badge>
        <Badge variant="neutral">
          {template.assetCount} {template.assetCount === 1 ? "asset" : "assets"}
        </Badge>
      </div>
      {/* Actions sit above the card's stretched link. */}
      <div className="relative z-10 mt-auto flex flex-wrap gap-2">
        {canRegisterAssets(role) ? (
          <Button asChild size="sm" variant="secondary" className="h-9">
            <Link href={`/assets/new/${template.id}`}>
              <PlusCircle /> Register with this
            </Link>
          </Button>
        ) : null}
        {canManageTemplates(role) ? (
          <Button asChild size="sm" variant="ghost" className="h-9">
            <Link href={`/templates/new?from=${template.id}`}>
              <Copy /> Duplicate
            </Link>
          </Button>
        ) : null}
        {canEditTemplate(template, role) ? (
          <Button asChild size="sm" variant="ghost" className="h-9">
            <Link href={`/templates/${template.id}/edit`}>
              <Pencil /> Edit
            </Link>
          </Button>
        ) : null}
      </div>
    </article>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-44 rounded-xl" />
      ))}
    </div>
  );
}
