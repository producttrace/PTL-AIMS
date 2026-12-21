import Image from "next/image";
import type { Label } from "@/lib/labels";
import { cn } from "@/lib/utils";

/**
 * A 50 × 30 mm asset label (DESIGN.md, QR label): ink on white in either
 * theme, a thin brand-red stripe and the PTL mark, QR on the left with its
 * quiet zone, the Asset ID in Geist Mono beside it and the name below,
 * truncated to two lines.
 */
export function QrLabel({ label, className }: { label: Label; className?: string }) {
  return (
    <figure
      className={cn(
        "qr-label relative flex h-[30mm] w-[50mm] shrink-0 overflow-hidden bg-label-paper text-brand-ink",
        className,
      )}
      aria-label={`Label for ${label.assetId}, ${label.name}`}
    >
      <span className="absolute inset-y-0 left-0 w-[1.2mm] bg-brand-red" aria-hidden />
      <svg
        viewBox={`0 0 ${label.qr.size} ${label.qr.size}`}
        className="ml-[1.2mm] h-[27mm] w-[27mm] shrink-0 self-center"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`QR code for ${label.url}`}
      >
        <rect width={label.qr.size} height={label.qr.size} className="fill-label-paper" />
        <path d={label.qr.path} className="fill-brand-ink" />
      </svg>
      <figcaption className="flex min-w-0 flex-1 flex-col justify-between py-[2.2mm] pr-[2mm]">
        <span className="flex items-center gap-[1mm]">
          {/* The label is always paper white, so the logo needs no backing here. */}
          <Image src="/brand/ptl-logo.png" alt="PTL" width={40} height={40} className="size-[6.5mm]" />
          <span className="text-[1.7mm] leading-none font-medium tracking-wide uppercase">Asset</span>
        </span>
        <span className="font-mono text-[3mm] leading-none font-semibold tracking-tight">{label.assetId}</span>
        <span className="line-clamp-2 text-[2.3mm] leading-[1.2] font-medium break-words">{label.name}</span>
      </figcaption>
    </figure>
  );
}
