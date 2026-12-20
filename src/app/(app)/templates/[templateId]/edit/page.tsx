import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { TemplateBuilder } from "@/components/template-builder/template-builder";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { requireRole } from "@/lib/session";
import { contentOf, getTemplate } from "@/lib/templates/store";
import { NoAccess } from "@/components/no-access";
import { ROLES } from "@/lib/roles";
import { canEditTemplate, canManageTemplates } from "@/lib/templates/versioning";
import { saveTemplateAction } from "../../actions";

export const metadata: Metadata = { title: "Edit template" };

export default function EditTemplatePage({ params }: PageProps<"/templates/[templateId]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <EditTemplate params={params} />
    </Suspense>
  );
}

async function EditTemplate({ params }: Pick<PageProps<"/templates/[templateId]/edit">, "params">) {
  const user = await requireRole(ROLES);
  if (!canManageTemplates(user.role)) {
    return (
      <NoAccess backHref="/templates" backLabel="Back to templates">
        Templates are created and changed by staff and admins.
      </NoAccess>
    );
  }
  const { templateId } = await params;
  if (!z.uuid().safeParse(templateId).success) notFound();
  const found = await getTemplate(db(), templateId);
  if (!found) notFound();
  // Built-ins are duplicated, never edited in place.
  if (!canEditTemplate(found.template, user.role)) redirect(`/templates/new?from=${templateId}`);

  return (
    <div className="space-y-6">
      <Link href={`/templates/${templateId}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to template
      </Link>
      <PageHeader title={`Edit ${found.version.name}`} />
      <TemplateBuilder
        mode="edit"
        initial={contentOf(found.version)}
        action={saveTemplateAction.bind(null, templateId)}
        note={
          <p className="flex items-start gap-2 rounded-xl border border-state-info/30 bg-state-info/10 px-4 py-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-state-info" aria-hidden />
            <span>
              Saving creates version {found.template.currentVersion + 1}. Assets already registered keep version{" "}
              {found.template.currentVersion} and its fields.
            </span>
          </p>
        }
      />
    </div>
  );
}
