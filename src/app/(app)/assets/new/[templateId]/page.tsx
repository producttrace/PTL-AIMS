import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { NoAccess } from "@/components/no-access";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { listEntries } from "@/lib/lists/store";
import { getTemplate } from "@/lib/templates/store";
import { RegisterAssetForm } from "./register-asset-form";

export const metadata: Metadata = { title: "Register an asset" };

export default function RegisterAssetPage({ params }: PageProps<"/assets/new/[templateId]">) {
  return (
    <>
      <Link href="/assets/new" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Choose a different template
      </Link>
      <Suspense fallback={<FormSkeleton />}>
        <RegisterAsset params={params} />
      </Suspense>
    </>
  );
}

async function RegisterAsset({ params }: Pick<PageProps<"/assets/new/[templateId]">, "params">) {
  const user = await requireRole(ROLES);
  if (!canRegisterAssets(user.role)) return <NoAccess>Registering assets is done by the asset office (staff and admins).</NoAccess>;
  const { templateId } = await params;
  if (!z.uuid().safeParse(templateId).success) notFound();
  const [found, departments, locations] = await Promise.all([
    getTemplate(db(), templateId),
    listEntries(db(), "department"),
    listEntries(db(), "location"),
  ]);
  if (!found) notFound();
  const { template, version } = found;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Register an asset · Step 2 of 2"
        title={`Register: ${version.name}`}
        description="Fill in what you know. Fields marked * are required. The permanent Asset ID is issued by the system when you register."
      />
      <RegisterAssetForm
        templateId={template.id}
        templateVersion={version.version}
        templateName={version.name}
        templateSlug={template.slug}
        defaultCategory={version.category}
        fields={version.fields}
        departments={departments}
        locations={locations}
      />
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-9 w-96 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}
