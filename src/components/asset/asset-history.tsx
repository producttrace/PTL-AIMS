import { BadgeCheck, FilePlus2, MapPin, ShieldAlert, ShieldCheck, UserRoundCheck, Wrench, type LucideIcon } from "lucide-react";
import { LocalTime } from "@/components/local-time";
import { CopyButton } from "@/components/copy-button";
import type { EventType } from "@/lib/history/event-types";
import { shortHash, type ChainCheck } from "@/lib/history/hash-chain";
import type { EventView } from "@/lib/history/view";
import { cn } from "@/lib/utils";

const EVENT_ICONS: Record<EventType, LucideIcon> = {
  register: FilePlus2,
  assign: UserRoundCheck,
  move: MapPin,
  verify: BadgeCheck,
  maintain: Wrench,
};

/**
 * The asset's history timeline, newest first, with the result of re-checking
 * its hash chain above it (DESIGN.md, History timeline). Signed-in viewers
 * only: the caller checks `view.canSeeHistory`, and the events are already
 * filtered for the viewer by toEventViews.
 */
export function AssetHistory({ events, chain }: { events: EventView[]; chain: ChainCheck }) {
  return (
    <div className="space-y-5">
      <ChainBanner chain={chain} />
      <ol className="relative space-y-6 border-l border-border pl-6" aria-label="Events, newest first">
        {events.map((event) => {
          const Icon = EVENT_ICONS[event.type];
          const broken = !chain.ok && event.sequence === chain.brokenAt;
          const untrusted = !chain.ok && event.sequence > chain.brokenAt;
          return (
            <li key={event.id} className="relative">
              <span
                className={cn(
                  "absolute top-0 -left-[2.375rem] flex size-7 items-center justify-center rounded-full border bg-card ring-4 ring-card",
                  broken ? "border-destructive text-destructive" : "border-border text-muted-foreground",
                )}
                aria-hidden
              >
                <Icon className="size-3.5" />
              </span>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <p className="text-sm font-medium">{event.title}</p>
                <span className="font-mono text-xs text-muted-foreground">#{event.sequence}</span>
              </div>
              {event.summary ? <p className="mt-0.5 text-sm">{event.summary}</p> : null}
              {event.details.length ? (
                <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">
                  {event.details.map((detail) => (
                    <div key={detail.label} className="contents">
                      <dt className="text-muted-foreground">{detail.label}</dt>
                      <dd className="break-words">{detail.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {event.note ? <p className="mt-1.5 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs">“{event.note}”</p> : null}
              <p className="mt-1.5 text-xs text-muted-foreground">
                {event.actorName} · <LocalTime value={event.occurredAt.toISOString()} />
              </p>
              <p className="mt-1 flex items-center gap-1 font-mono text-xs text-muted-foreground">
                <span title={event.hash}>{shortHash(event.hash)}</span>
                <CopyButton value={event.hash} label={`Copy the seal of event ${event.sequence}`} />
                {broken ? (
                  <span className="ml-1 inline-flex items-center gap-1 font-sans font-medium text-destructive">
                    <ShieldAlert className="size-3.5" aria-hidden /> Fails the check
                  </span>
                ) : untrusted ? (
                  <span className="ml-1 font-sans">Cannot be trusted until the break is resolved</span>
                ) : null}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** "Chain intact" or "Chain broken", recomputed from the stored events on every page load. */
function ChainBanner({ chain }: { chain: ChainCheck }) {
  if (chain.ok) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg border border-state-good/30 bg-state-good/10 px-3 py-2.5 text-sm">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-state-good" aria-hidden />
        <div className="min-w-0">
          <p className="font-medium text-state-good">Chain intact</p>
          <p className="text-xs text-muted-foreground">
            All {chain.count} {chain.count === 1 ? "event was" : "events were"} re-checked against their seals just now.
            {chain.headHash ? (
              <>
                {" "}
                Latest seal <span className="font-mono" title={chain.headHash}>{shortHash(chain.headHash)}</span>.
              </>
            ) : null}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm">
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0">
        <p className="font-medium text-destructive">Chain broken at event #{chain.brokenAt}</p>
        <p className="text-xs text-muted-foreground">{chain.reason} Report this to the asset office.</p>
      </div>
    </div>
  );
}
