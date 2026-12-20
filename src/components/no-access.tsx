import Link from "next/link";
import { ShieldX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

/** Shown instead of a page the signed-in role may not use. */
export function NoAccess({ children, backHref = "/assets", backLabel = "Back to assets" }: { children: React.ReactNode; backHref?: string; backLabel?: string }) {
  return (
    <EmptyState
      icon={ShieldX}
      action={
        <Button asChild variant="outline">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      }
    >
      {children}
    </EmptyState>
  );
}
