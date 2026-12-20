import { formatKes } from "@/lib/format";
import { describePosition, formatCoordinates, positionFromPayload } from "@/lib/geo/position";
import type { Viewer } from "@/lib/roles";
import type { EventType } from "./event-types";
import {
  canSeeCosts,
  conditionLabel,
  EVENT_LABELS,
  MAINTENANCE_KIND_LABELS,
  statusLabel,
  type EventChanges,
  type MaintenanceKind,
} from "./events";

/*
 * Role-based history views (CLAUDE.md, Privacy). Event payloads hold
 * everything an event recorded, including costs and template values, so they
 * never go to the browser as they are. toEventViews turns them into display
 * lines this viewer may see. Public viewers get no history at all.
 */

/** The fields of a stored event that the view needs. */
export type EventRecord = {
  id: string;
  sequence: number;
  type: EventType;
  payload: unknown;
  actorName: string;
  occurredAt: Date;
  hash: string;
};

export type EventDetail = { label: string; value: string };

export type EventView = {
  id: string;
  sequence: number;
  type: EventType;
  title: string;
  /** One line under the title, such as the maintenance summary. */
  summary?: string;
  details: EventDetail[];
  note?: string;
  actorName: string;
  occurredAt: Date;
  hash: string;
};

/** Newest first, filtered for the viewer. */
export function toEventViews(events: readonly EventRecord[], viewer: Viewer): EventView[] {
  if (viewer === "public") return [];
  return events.map((event) => toEventView(event, viewer)).reverse();
}

export function toEventView(event: EventRecord, viewer: Exclude<Viewer, "public">): EventView {
  const p = asRecord(event.payload);
  const base = {
    id: event.id,
    sequence: event.sequence,
    type: event.type,
    title: EVENT_LABELS[event.type] ?? event.type,
    actorName: event.actorName,
    occurredAt: event.occurredAt,
    hash: event.hash,
    note: text(p.note),
  };
  const changes = asRecord(p.changes) as EventChanges;

  switch (event.type) {
    case "register": {
      const core = asRecord(p.core);
      const details: EventDetail[] = [];
      if (text(p.templateName)) details.push({ label: "Template", value: `${text(p.templateName)} (version ${p.templateVersion})` });
      if (text(core.homeLocation)) details.push({ label: "Home location", value: text(core.homeLocation)! });
      details.push({ label: "Custodian", value: text(core.custodianName) ?? "None" });
      details.push(...positionDetails(p.position));
      // Template values and acquisition data stay out of the timeline; the profile shows them by role.
      return { ...base, title: "Registered", details };
    }
    case "verify":
      return {
        ...base,
        title: changes.currentLocation || changes.condition ? "Verified, with changes" : "Verified",
        summary: `Seen at ${text(p.location) ?? "its location"} in ${conditionLabel(String(p.condition)).toLowerCase()} condition.`,
        details: [...changeDetails(changes), ...positionDetails(p.position)],
      };
    case "move":
      return {
        ...base,
        title: `Moved to ${text(p.location) ?? "a new location"}`,
        details: [...changeDetails(changes), ...positionDetails(p.position)],
      };
    case "assign": {
      const name = text(p.custodianName);
      return {
        ...base,
        title: name ? `Assigned to ${name}` : "Returned to the asset office",
        details: changeDetails(changes),
      };
    }
    case "maintain": {
      const details: EventDetail[] = [];
      if (text(p.performedBy)) details.push({ label: "Performed by", value: text(p.performedBy)! });
      if (typeof p.cost === "number" && canSeeCosts(viewer)) details.push({ label: "Cost", value: formatKes(p.cost) });
      details.push(...changeDetails(changes));
      return {
        ...base,
        title: MAINTENANCE_KIND_LABELS[p.kind as MaintenanceKind] ?? "Maintenance",
        summary: text(p.summary),
        details,
      };
    }
  }
}

/** The pin an event recorded, if any. History is technician-and-up only, like positions. */
function positionDetails(value: unknown): EventDetail[] {
  const position = positionFromPayload(value);
  if (!position) return [];
  return [{ label: "Pinned at", value: `${formatCoordinates(position)} · ${describePosition(position)}` }];
}

function changeDetails(changes: EventChanges): EventDetail[] {
  const out: EventDetail[] = [];
  const arrow = (from: string, to: string) => `${from} → ${to}`;
  if (changes.currentLocation) out.push({ label: "Location", value: arrow(changes.currentLocation.from, changes.currentLocation.to) });
  if (changes.custodianName) {
    out.push({ label: "Custodian", value: arrow(changes.custodianName.from ?? "None", changes.custodianName.to ?? "None") });
  }
  if (changes.custodianContact && changes.custodianContact.to) out.push({ label: "Contact", value: changes.custodianContact.to });
  if (changes.status) out.push({ label: "Status", value: arrow(statusLabel(changes.status.from), statusLabel(changes.status.to)) });
  if (changes.condition) {
    out.push({ label: "Condition", value: arrow(conditionLabel(changes.condition.from), conditionLabel(changes.condition.to)) });
  }
  return out;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}
