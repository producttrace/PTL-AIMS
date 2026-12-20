import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** One labelled fact in a key-facts card. Empty values read "Not recorded". */
export function Fact({ label, icon: Icon, children }: { label: string; icon?: LucideIcon; children: React.ReactNode }) {
  const empty = children === null || children === undefined || children === "";
  return (
    <div className="space-y-1">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
        {label}
      </dt>
      <dd className={cn("text-sm", empty && "text-muted-foreground")}>{empty ? "Not recorded" : children}</dd>
    </div>
  );
}
