import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Copy } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { TemplateBuilder } from "@/components/template-builder/template-builder";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { requireRole } from "@/lib/session";
import { getTemplate, contentOf } from "@/lib/templates/store";
import { NoAccess } from "@/components/no-access";
import { ROLES } from "@/lib/roles";
import { canManageTemplates, duplicateName } from "@/lib/templates/versioning";
import { createTemplateAction } from "../actions";

export const metadata: Metadata = { title: "New template" };

export default function NewTemplatePage({ searchParams }: PageProps<"/templates/new">) {
  return (
    <>
      <Link href="/templates" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All templates
      </Link>
      <Suspense fallback={<BuilderSkeleton />}>
        <NewTemplate searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewTemplate({ searchParams }: Pick<PageProps<"/templates/new">, "searchParams">) {
  const user = await requireRole(ROLES);
  if (!canManageTemplates(user.role)) {
    return (
      <NoAccess backHref="/templates" backLabel="Back to templates">
        Templates are created and changed by staff and admins.
      </NoAccess>
    );
  }
  const { from } = await searchParams;

  if (typeof from === "string") {
    if (!z.uuid().safeParse(from).success) notFound();
    const source = await getTemplate(db(), from);
    if (!source) notFound();
    const content = contentOf(source.version);
    return (
      <div className="space-y-6">
        <PageHeader
          title="Duplicate a template"
          description="Adjust the copy to fit, then save it as a new template of your own. The original stays as it is."
        />
        <TemplateBuilder
          mode="create"
          initial={{ ...content, name: duplicateName(content.name) }}
          action={createTemplateAction.bind(null, source.template.id)}
          note={
            <p className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
              <Copy className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span>
                Copy of <span className="font-medium">{source.version.name}</span> (version {source.version.version})
              </span>
            </p>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Design a template"
        description="Name it, then add the fields you need. New fields are visible to staff only until you choose otherwise."
      />
      <TemplateBuilder
        mode="create"
        initial={{ name: "", description: "", category: "", fields: [] }}
        action={createTemplateAction.bind(null, null)}
      />
    </div>
  );
}

function BuilderSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-72" />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <Skeleton className="h-80 rounded-xl xl:col-span-2" />
      </div>
    </div>
  );
}
