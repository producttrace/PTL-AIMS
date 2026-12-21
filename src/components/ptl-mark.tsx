import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The Product Trace Limited logo. It sits on a small paper-white tile in both
 * themes, because the black "PTL" lettering would vanish on a dark background.
 */
export function PtlMark({ className, withName = false }: { className?: string; withName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-label-paper p-0.5 ring-1 ring-border">
        <Image src="/brand/ptl-logo.png" alt="" width={28} height={28} className="size-7" priority />
      </span>
      {withName ? (
        <span className="text-sm font-semibold tracking-tight">PTL AIMS</span>
      ) : (
        <span className="sr-only">Product Trace Limited</span>
      )}
    </span>
  );
}
