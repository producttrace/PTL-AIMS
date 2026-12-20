import { Suspense } from "react";
import type { Metadata } from "next";
import { Building2, MapPin, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { NoAccess } from "@/components/no-access";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { canManageLists } from "@/lib/lists/permissions";
import { LIST_LABELS, listEntries, type ListEntry, type ListKind } from "@/lib/lists/store";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { formatCoordinates } from "@/lib/geo/position";
import { AddListEntryForm } from "./add-list-entry-form";
import { LocationPinDialog } from "./location-pin-dialog";

export const metadata: Metadata = { title: "Departments and locations" };

export default function ListsPage() {
  return (
    <>
      <PageHeader
        title="Departments and locations"
        description="These lists feed the Department and Location dropdowns when you register an asset, so names stay the same everywhere. Entries can't be removed once added, because assets point at them."
      />
      <Suspense fallback={<ListsSkeleton />}>
        <Lists />
      </Suspense>
    </>
  );
}

async function Lists() {
  const user = await requireRole(ROLES);
  if (!canManageLists(user.role)) return <NoAccess>Departments and locations are managed by the asset office (staff and admins).</NoAccess>;
  const [departments, locations] = await Promise.all([listEntries(db(), "department"), listEntries(db(), "location")]);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ListCard kind="department" icon={Building2} entries={departments} description="The department that owns an asset." />
      <ListCard kind="location" icon={MapPin} entries={locations} description="Buildings, rooms, stores and sites where assets live. Pin each on the map so technicians can find it." />
    </div>
  );
}

function ListCard({ kind, icon: Icon, entries, description }: { kind: ListKind; icon: LucideIcon; entries: ListEntry[]; description: string }) {
  const { plural } = LIST_LABELS[kind];
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-medium">
          <Icon className="size-4 text-muted-foreground" aria-hidden /> {plural}
          <span className="text-sm font-normal text-muted-foreground">({entries.length})</span>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <AddListEntryForm kind={kind} />
        {entries.length ? (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0">
                  {e.name}
                  {kind === "location" && e.coordinates ? (
                    <span className="block font-mono text-xs text-muted-foreground">{formatCoordinates(e.coordinates)}</span>
                  ) : null}
                </span>
                {kind === "location" ? <LocationPinDialog id={e.id} name={e.name} coordinates={e.coordinates ?? null} /> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
            Nothing here yet. Add the first one above.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ListsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Skeleton className="h-96 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
