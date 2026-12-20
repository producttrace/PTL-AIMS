import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Copy, History, Pencil, PlusCircle } from "lucide-react";
import { z } from "zod";
import { LocalTime } from "@/components/local-time";
import { PageHeader } from "@/components/page-header";
import { TemplateIcon } from "@/components/template-icon";
import { VisibilityBadge } from "@/components/visibility-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/db";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { FIELD_TYPE_LABELS } from "@/lib/templates/fields";
import { getTemplate, listTemplateVersions } from "@/lib/templates/store";
import { canEditTemplate, canManageTemplates } from "@/lib/templates/versioning";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Template" };

export default function TemplatePage({ params, searchParams }: PageProps<"/templates/[templateId]">) {
  return (
    <>
      <Link href="/templates" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All templates
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <TemplateDetail params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TemplateDetail({ params, searchParams }: PageProps<"/templates/[templateId]">) {
  const user = await requireRole(ROLES);
  const [{ templateId }, { version: rawVersion }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(templateId).success) notFound();
  const requested = z.coerce.number().int().positive().safeParse(rawVersion);
  const found = await getTemplate(db(), templateId, requested.success ? requested.data : undefined);
  if (!found) notFound();
  const { template, version } = found;
  const versions = await listTemplateVersions(db(), template.id);
  const isLatest = version.version === template.currentVersion;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <TemplateIcon slug={template.slug} className="size-11" />
            {version.name}
          </span>
        }
        description={version.description || undefined}
        actions={
          <>
            {canRegisterAssets(user.role) && isLatest ? (
              <Button asChild variant="brand" size="lg" className="h-10">
                <Link href={`/assets/new/${template.id}`}>
                  <PlusCircle /> Register with this
                </Link>
              </Button>
            ) : null}
            {canManageTemplates(user.role) ? (
              <Button asChild variant="outline" size="lg" className="h-10">
                <Link href={`/templates/new?from=${template.id}`}>
                  <Copy /> Duplicate
                </Link>
              </Button>
            ) : null}
            {canEditTemplate(template, user.role) ? (
              <Button asChild variant="outline" size="lg" className="h-10">
                <Link href={`/templates/${template.id}/edit`}>
                  <Pencil /> Edit
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {template.isBuiltIn ? <Badge variant="outline">Built-in</Badge> : null}
        <Badge variant="neutral">Default category: {version.category}</Badge>
        <Badge variant={isLatest ? "good" : "caution"}>
          {isLatest ? <Check aria-hidden /> : <History aria-hidden />}
          Version {version.version}
          {isLatest ? " (latest)" : ` of ${template.currentVersion}`}
        </Badge>
      </div>

      {!isLatest ? (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-state-caution/30 bg-state-caution/10 px-4 py-3 text-sm">
          <History className="size-4 text-state-caution" aria-hidden />
          <span>You are viewing an older version. Assets registered on it keep these fields.</span>
          <Link href={`/templates/${template.id}`} className="font-medium underline underline-offset-4">
            See the latest version
          </Link>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-medium">Fields</CardTitle>
            <CardDescription>
              Collected on top of the core details every asset has. Visibility decides who sees a field when the label is scanned.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Field</TableHead>
                  <TableHead className="hidden sm:table-cell">Type</TableHead>
                  <TableHead className="pr-6">Visible to</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {version.fields.map((field) => (
                  <TableRow key={field.key}>
                    <TableCell className="pl-6 whitespace-normal">
                      <div className="font-medium">
                        {field.label}
                        {field.required ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">Required</span> : null}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground">{field.key}</div>
                      {field.type === "select" ? (
                        <div className="mt-1 text-xs text-muted-foreground">{field.options.join(" · ")}</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{FIELD_TYPE_LABELS[field.type]}</TableCell>
                    <TableCell className="pr-6">
                      <VisibilityBadge visibility={field.visibility} short />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-sm lg:self-start">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <History className="size-4 text-muted-foreground" aria-hidden /> Versions
            </CardTitle>
            <CardDescription>Saved versions never change.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-1">
              {versions.map((v) => (
                <li key={v.version}>
                  <Link
                    href={`/templates/${template.id}?version=${v.version}`}
                    aria-current={v.version === version.version ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted",
                      v.version === version.version && "bg-muted",
                    )}
                  >
                    <span>
                      <span className="font-medium">Version {v.version}</span>
                      <span className="block text-xs text-muted-foreground">
                        <LocalTime value={v.createdAt.toISOString()} format="date" />
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {v.assetCount} {v.assetCount === 1 ? "asset" : "assets"}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-11 w-72" />
      <Skeleton className="h-6 w-80" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-96 rounded-xl lg:col-span-2" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}
