import { LocalTime } from "@/components/local-time";
import type { AssetDetail } from "@/lib/assets/store";
import { shortHash } from "@/lib/history/hash-chain";

const EVENT_LABELS: Record<string, string> = {
  register: "Registered",
  assign: "Assigned",
  move: "Moved",
  verify: "Verified",
  maintain: "Maintained",
};

/**
 * The asset's events, oldest first. Signed-in viewers only: the caller checks
 * `view.canSeeHistory` before rendering it. The full timeline (icons, chain
 * check) arrives with event recording.
 */
export function AssetHistory({ events }: { events: AssetDetail["events"] }) {
  return (
    <ol className="relative space-y-5 border-l border-border pl-5">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span className="absolute top-1 -left-[1.6rem] flex size-3 items-center justify-center rounded-full bg-brand-red ring-4 ring-card" aria-hidden />
          <p className="text-sm font-medium">{EVENT_LABELS[event.type] ?? event.type}</p>
          <p className="text-xs text-muted-foreground">
            {event.actorName} · <LocalTime value={event.occurredAt.toISOString()} />
          </p>
          <p className="mt-1 font-mono text-xs text-muted-foreground" title={event.hash}>
            {shortHash(event.hash)}
          </p>
        </li>
      ))}
    </ol>
  );
}
