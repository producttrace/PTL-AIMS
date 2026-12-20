import { z } from "zod";
import { ASSET_CONDITIONS, CONDITION_LABELS, STATUS_LABELS, type AssetCondition, type AssetStatus } from "@/lib/assets/core";
import { positionSchema, type Position } from "@/lib/geo/position";
import { hasRole, type Role, type Viewer } from "@/lib/roles";
import type { EventType } from "./event-types";

/*
 * Recording what happens to an asset after it is registered (CLAUDE.md,
 * History): assign, move, verify and maintain. Each kind has a Zod input
 * schema, shared by the form and the server, and a pure planner that turns the
 * input and the asset's current state into the event payload and the state
 * change. The store appends the event and applies the change in one
 * transaction, so there is never a state change without an event.
 * Client-safe: no server imports.
 */

/** Event kinds a person can record. "register" is written only by registration. */
export const RECORDABLE_EVENT_TYPES = ["verify", "maintain", "move", "assign"] as const satisfies readonly EventType[];
export type RecordableEventType = (typeof RECORDABLE_EVENT_TYPES)[number];

/**
 * Who may record what. Technicians work in the field: they verify, maintain
 * and move. Custody (who holds an asset) is the asset office's call.
 */
const RECORDERS: Record<RecordableEventType, readonly Role[]> = {
  verify: ["admin", "staff", "technician"],
  maintain: ["admin", "staff", "technician"],
  move: ["admin", "staff", "technician"],
  assign: ["admin", "staff"],
};

export function canRecordEvent(viewer: Viewer, type: RecordableEventType): boolean {
  return hasRole(viewer, RECORDERS[type]);
}

export function recordableEventTypes(viewer: Viewer): RecordableEventType[] {
  return RECORDABLE_EVENT_TYPES.filter((type) => canRecordEvent(viewer, type));
}

/** Maintenance cost is financial data: staff and admin only (CLAUDE.md, Privacy). */
export function canSeeCosts(viewer: Viewer): boolean {
  return hasRole(viewer, ["admin", "staff"]);
}

export const EVENT_LABELS: Record<EventType, string> = {
  register: "Registered",
  assign: "Assigned",
  move: "Moved",
  verify: "Verified",
  maintain: "Maintained",
};

/** Button and sheet titles for recording each kind of event. */
export const RECORD_ACTION_LABELS: Record<RecordableEventType, string> = {
  verify: "Verify",
  maintain: "Log maintenance",
  move: "Move",
  assign: "Assign",
};

export const MAINTENANCE_KINDS = ["service", "repair", "inspection", "upgrade"] as const;
export type MaintenanceKind = (typeof MAINTENANCE_KINDS)[number];
export const MAINTENANCE_KIND_LABELS: Record<MaintenanceKind, string> = {
  service: "Routine service",
  repair: "Repair",
  inspection: "Inspection",
  upgrade: "Upgrade",
};

/** Statuses a maintenance record can leave the asset in. Retiring is disposal, which is out of scope. */
export const MAINTENANCE_STATUSES = ["active", "in_maintenance", "in_storage"] as const satisfies readonly AssetStatus[];

/* ---------- Input schemas (form and server) ---------- */

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : undefined));

const note = optionalText("Note", 500);

export const verifyInputSchema = z.object({
  type: z.literal("verify"),
  /** Where the asset was actually found. */
  locationId: z.uuid({ error: "Choose where the asset is" }),
  condition: z.enum(ASSET_CONDITIONS, { error: "Choose the condition you saw" }),
  /** Where exactly, from the device's GPS or a pin placed by hand. Optional. */
  position: positionSchema.optional(),
  note,
});

export const moveInputSchema = z.object({
  type: z.literal("move"),
  locationId: z.uuid({ error: "Choose where it is going" }),
  position: positionSchema.optional(),
  note,
});

export const assignInputSchema = z.object({
  type: z.literal("assign"),
  /** Empty means the asset is returned to the asset office, with no custodian. */
  custodianName: optionalText("Custodian name", 120),
  custodianContact: optionalText("Custodian contact", 160),
  note,
});

export const maintainInputSchema = z.object({
  type: z.literal("maintain"),
  kind: z.enum(MAINTENANCE_KINDS, { error: "Choose the kind of work" }),
  summary: z
    .string({ error: "Describe the work" })
    .trim()
    .min(1, "Describe the work")
    .max(500, "Keep the description to 500 characters"),
  performedBy: optionalText("Performed by", 120),
  /** KES. Only staff and admin may enter it. */
  cost: z
    .union([z.literal(""), z.coerce.number({ error: "Enter a number" })])
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0 && v <= 1e12), "Enter a cost of 0 or more"),
  statusAfter: z.enum(MAINTENANCE_STATUSES, { error: "Choose the status after this work" }),
  conditionAfter: z.enum(ASSET_CONDITIONS, { error: "Choose the condition after this work" }),
});

export const recordEventInputSchema = z.discriminatedUnion("type", [
  verifyInputSchema,
  moveInputSchema,
  assignInputSchema,
  maintainInputSchema,
]);

export type RecordEventInput = z.output<typeof recordEventInputSchema>;
export type RecordEventFormInput = z.input<typeof recordEventInputSchema>;

/* ---------- Planning: input + current state → payload + state change ---------- */

/** The parts of an asset's current state that events change. */
export type AssetState = {
  status: AssetStatus;
  condition: AssetCondition;
  currentLocation: { id: string; name: string };
  custodianName: string | null;
  custodianContact: string | null;
};

type Change<T> = { from: T; to: T };

/** What an event changed, recorded in its payload so the hash covers it. */
export type EventChanges = {
  status?: Change<AssetStatus>;
  condition?: Change<AssetCondition>;
  currentLocation?: Change<string>;
  custodianName?: Change<string | null>;
  custodianContact?: Change<string | null>;
};

export type VerifyPayload = { location: string; condition: AssetCondition; position?: Position; note?: string; changes: EventChanges };
export type MovePayload = { location: string; position?: Position; note?: string; changes: EventChanges };
export type AssignPayload = { custodianName: string | null; custodianContact: string | null; note?: string; changes: EventChanges };
export type MaintainPayload = {
  kind: MaintenanceKind;
  summary: string;
  performedBy?: string;
  cost?: number;
  changes: EventChanges;
};
export type RecordedEventPayload = VerifyPayload | MovePayload | AssignPayload | MaintainPayload;

/** Column updates for the asset row. Only keys that change are present. */
export type AssetStateUpdate = {
  status?: AssetStatus;
  condition?: AssetCondition;
  currentLocationId?: string;
  custodianName?: string | null;
  custodianContact?: string | null;
  /** A new pinned position, or null to clear a pin that no longer applies (the asset moved without one). */
  position?: Position | null;
};

export type EventPlan =
  | { ok: true; payload: RecordedEventPayload; update: AssetStateUpdate }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Works out an event's payload and the asset's new state. `location` is the
 * list entry the input's locationId points at, already looked up on the server.
 */
export function planEvent(
  state: AssetState,
  input: RecordEventInput,
  context: { viewer: Viewer; location?: { id: string; name: string } | null },
): EventPlan {
  if (!canRecordEvent(context.viewer, input.type)) {
    return { ok: false, error: `Your role cannot record “${RECORD_ACTION_LABELS[input.type].toLowerCase()}” events.` };
  }
  if (state.status === "retired" && input.type !== "verify") {
    return { ok: false, error: "This asset is retired. It can still be verified, but not moved, assigned or maintained." };
  }

  const changes: EventChanges = {};
  const update: AssetStateUpdate = {};
  const setLocation = (to: { id: string; name: string }) => {
    if (to.id === state.currentLocation.id) return;
    changes.currentLocation = { from: state.currentLocation.name, to: to.name };
    update.currentLocationId = to.id;
  };
  const setStatus = (to: AssetStatus) => {
    if (to === state.status) return;
    changes.status = { from: state.status, to };
    update.status = to;
  };
  const setCondition = (to: AssetCondition) => {
    if (to === state.condition) return;
    changes.condition = { from: state.condition, to };
    update.condition = to;
  };

  switch (input.type) {
    case "verify": {
      if (!context.location) return missingLocation();
      setLocation(context.location);
      setCondition(input.condition);
      setPosition(update, input.position, update.currentLocationId !== undefined);
      return {
        ok: true,
        payload: { location: context.location.name, condition: input.condition, position: input.position, note: input.note, changes },
        update,
      };
    }
    case "move": {
      if (!context.location) return missingLocation();
      if (context.location.id === state.currentLocation.id) {
        return { ok: false, error: "Check the highlighted fields.", fieldErrors: { locationId: `It is already at ${state.currentLocation.name}.` } };
      }
      setLocation(context.location);
      setPosition(update, input.position, true);
      return { ok: true, payload: { location: context.location.name, position: input.position, note: input.note, changes }, update };
    }
    case "assign": {
      const name = input.custodianName ?? null;
      const contact = name ? (input.custodianContact ?? null) : null;
      if (name === state.custodianName && contact === state.custodianContact) {
        return {
          ok: false,
          error: name ? `${name} already holds this asset with these details.` : "This asset has no custodian already.",
        };
      }
      if (name !== state.custodianName) {
        changes.custodianName = { from: state.custodianName, to: name };
        update.custodianName = name;
      }
      if (contact !== state.custodianContact) {
        changes.custodianContact = { from: state.custodianContact, to: contact };
        update.custodianContact = contact;
      }
      // Handing an asset out puts it in use; returning it puts it in storage.
      if (name && state.status === "in_storage") setStatus("active");
      if (!name && state.status === "active") setStatus("in_storage");
      return { ok: true, payload: { custodianName: name, custodianContact: contact, note: input.note, changes }, update };
    }
    case "maintain": {
      if (input.cost !== undefined && !canSeeCosts(context.viewer)) {
        return { ok: false, error: "Only the asset office can record maintenance costs.", fieldErrors: { cost: "Leave this empty." } };
      }
      setStatus(input.statusAfter);
      setCondition(input.conditionAfter);
      return {
        ok: true,
        payload: { kind: input.kind, summary: input.summary, performedBy: input.performedBy, cost: input.cost, changes },
        update,
      };
    }
  }
}

/**
 * A new pin replaces the old one. Without one, the old pin stays if the asset
 * is still where it was, and is cleared if it moved: a stale pin would send a
 * technician to the wrong place. The map then falls back to the site's pin.
 */
function setPosition(update: AssetStateUpdate, position: Position | undefined, moved: boolean) {
  if (position) update.position = position;
  else if (moved) update.position = null;
}

function missingLocation(): EventPlan {
  return {
    ok: false,
    error: "Check the highlighted fields.",
    fieldErrors: { locationId: "That location is no longer on the list. Choose another." },
  };
}

/* ---------- Display helpers ---------- */

export function statusLabel(value: string): string {
  return STATUS_LABELS[value as AssetStatus] ?? value;
}

export function conditionLabel(value: string): string {
  return CONDITION_LABELS[value as AssetCondition] ?? value;
}
