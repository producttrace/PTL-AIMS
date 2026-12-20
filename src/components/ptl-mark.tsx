import { cn } from "@/lib/utils";

/** PTL identity mark. Placeholder lettermark until the real logo artwork is supplied. */
export function PtlMark({ className, withName = false }: { className?: string; withName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden
        className="inline-flex size-8 items-center justify-center rounded-md bg-brand-red text-xs font-bold tracking-tight text-brand-red-foreground"
      >
        PTL
      </span>
      {withName ? (
        <span className="text-sm font-semibold tracking-tight">PTL AIMS</span>
      ) : (
        <span className="sr-only">Product Trace Limited</span>
      )}
    </span>
  );
}
