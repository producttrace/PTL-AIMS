import { describe, expect, it } from "vitest";
import { canRecordEvent, planEvent, recordableEventTypes, recordEventInputSchema, type AssetState } from "./events";

const ROOM_304 = { id: "00000000-0000-4000-8000-000000000304", name: "Head Office, Room 304" };
const KISUMU = { id: "00000000-0000-4000-8000-000000000999", name: "Kisumu branch office" };

const state: AssetState = {
  status: "active",
  condition: "good",
  currentLocation: ROOM_304,
  custodianName: "Grace Wanjiru",
  custodianContact: "+254 712 000 101",
};

const parse = (input: unknown) => recordEventInputSchema.parse(input);

describe("who may record events", () => {
  it("lets technicians verify, maintain and move, but not assign", () => {
    expect(recordableEventTypes("technician")).toEqual(["verify", "maintain", "move"]);
    expect(canRecordEvent("technician", "assign")).toBe(false);
  });

  it("lets staff and admin record everything, and the public nothing", () => {
    expect(recordableEventTypes("staff")).toEqual(["verify", "maintain", "move", "assign"]);
    expect(recordableEventTypes("admin")).toEqual(["verify", "maintain", "move", "assign"]);
    expect(recordableEventTypes("public")).toEqual([]);
  });

  it("refuses an event the role may not record, even if the client sends it", () => {
    const plan = planEvent(state, parse({ type: "assign", custodianName: "Someone" }), { viewer: "technician" });
    expect(plan.ok).toBe(false);
  });
});

describe("planEvent", () => {
  it("verify with nothing new records no changes", () => {
    const plan = planEvent(state, parse({ type: "verify", locationId: ROOM_304.id, condition: "good" }), {
      viewer: "technician",
      location: ROOM_304,
    });
    expect(plan).toEqual({ ok: true, payload: { location: ROOM_304.name, condition: "good", changes: {} }, update: {} });
  });

  it("verify somewhere else updates the location and condition", () => {
    const plan = planEvent(state, parse({ type: "verify", locationId: KISUMU.id, condition: "fair", note: "Found in a drawer" }), {
      viewer: "technician",
      location: KISUMU,
    });
    // Found somewhere else with no new pin: the old pin no longer applies.
    expect(plan.ok && plan.update).toEqual({ currentLocationId: KISUMU.id, condition: "fair", position: null });
    expect(plan.ok && plan.payload.changes).toEqual({
      currentLocation: { from: ROOM_304.name, to: KISUMU.name },
      condition: { from: "good", to: "fair" },
    });
  });

  it("move refuses the location the asset is already at", () => {
    const plan = planEvent(state, parse({ type: "move", locationId: ROOM_304.id }), { viewer: "staff", location: ROOM_304 });
    expect(plan.ok).toBe(false);
    expect(!plan.ok && plan.fieldErrors?.locationId).toMatch(/already/);
  });

  it("move needs a real list entry", () => {
    const plan = planEvent(state, parse({ type: "move", locationId: KISUMU.id }), { viewer: "staff", location: null });
    expect(plan.ok).toBe(false);
  });

  it("returning an asset clears the custodian and puts it in storage", () => {
    const plan = planEvent(state, parse({ type: "assign", custodianName: "" }), { viewer: "staff" });
    expect(plan.ok && plan.update).toEqual({ custodianName: null, custodianContact: null, status: "in_storage" });
  });

  it("assigning a stored asset puts it in use", () => {
    const stored: AssetState = { ...state, status: "in_storage", custodianName: null, custodianContact: null };
    const plan = planEvent(stored, parse({ type: "assign", custodianName: "Brian Otieno", custodianContact: "brian@example.test" }), {
      viewer: "admin",
    });
    expect(plan.ok && plan.update).toEqual({ custodianName: "Brian Otieno", custodianContact: "brian@example.test", status: "active" });
  });

  it("assigning the same custodian again is refused", () => {
    const plan = planEvent(state, parse({ type: "assign", custodianName: "Grace Wanjiru", custodianContact: "+254 712 000 101" }), {
      viewer: "staff",
    });
    expect(plan.ok).toBe(false);
  });

  it("maintenance sets the status and condition it leaves the asset in", () => {
    const input = parse({ type: "maintain", kind: "repair", summary: "Replaced battery", cost: "8500", statusAfter: "active", conditionAfter: "good" });
    const plan = planEvent({ ...state, status: "in_maintenance", condition: "poor" }, input, { viewer: "staff" });
    expect(plan.ok && plan.payload).toMatchObject({ kind: "repair", summary: "Replaced battery", cost: 8500 });
    expect(plan.ok && plan.update).toEqual({ status: "active", condition: "good" });
  });

  it("technicians cannot record a maintenance cost", () => {
    const input = parse({ type: "maintain", kind: "repair", summary: "Fixed hinge", cost: "1200", statusAfter: "active", conditionAfter: "good" });
    expect(planEvent(state, input, { viewer: "technician" }).ok).toBe(false);
    const free = parse({ type: "maintain", kind: "repair", summary: "Fixed hinge", cost: "", statusAfter: "active", conditionAfter: "good" });
    expect(planEvent(state, free, { viewer: "technician" }).ok).toBe(true);
  });

  it("a retired asset can only be verified", () => {
    const retired: AssetState = { ...state, status: "retired" };
    expect(planEvent(retired, parse({ type: "move", locationId: KISUMU.id }), { viewer: "admin", location: KISUMU }).ok).toBe(false);
    expect(
      planEvent(retired, parse({ type: "verify", locationId: ROOM_304.id, condition: "good" }), { viewer: "admin", location: ROOM_304 }).ok,
    ).toBe(true);
  });
});

describe("positions on verify and move", () => {
  const PIN = { lat: -1.2985301234, lng: 36.8149, accuracyM: 8.4, source: "device" };

  it("verify with a GPS fix pins the asset and records the fix in the payload, rounded", () => {
    const plan = planEvent(state, parse({ type: "verify", locationId: ROOM_304.id, condition: "good", position: PIN }), {
      viewer: "technician",
      location: ROOM_304,
    });
    const expected = { lat: -1.29853, lng: 36.8149, accuracyM: 8, source: "device" };
    expect(plan.ok && plan.payload).toMatchObject({ position: expected });
    expect(plan.ok && plan.update).toEqual({ position: expected });
  });

  it("verify in the same place without a pin keeps the old pin", () => {
    const plan = planEvent(state, parse({ type: "verify", locationId: ROOM_304.id, condition: "good" }), {
      viewer: "technician",
      location: ROOM_304,
    });
    expect(plan.ok && "position" in plan.update).toBe(false);
  });

  it("move without a pin clears the old one; with a pin, replaces it", () => {
    const without = planEvent(state, parse({ type: "move", locationId: KISUMU.id }), { viewer: "technician", location: KISUMU });
    expect(without.ok && without.update.position).toBeNull();
    const withPin = planEvent(state, parse({ type: "move", locationId: KISUMU.id, position: { lat: -0.1022, lng: 34.7617, source: "map" } }), {
      viewer: "technician",
      location: KISUMU,
    });
    expect(withPin.ok && withPin.update.position).toEqual({ lat: -0.1022, lng: 34.7617, source: "map" });
  });

  it("rejects coordinates off the globe and unknown sources", () => {
    const bad = (position: unknown) => recordEventInputSchema.safeParse({ type: "move", locationId: KISUMU.id, position }).success;
    expect(bad({ lat: 91, lng: 0, source: "device" })).toBe(false);
    expect(bad({ lat: 0, lng: -181, source: "device" })).toBe(false);
    expect(bad({ lat: 0, lng: 0, source: "guess" })).toBe(false);
    expect(bad({ lat: "-1.2", lng: 36.8, source: "map" })).toBe(false);
  });
});

describe("recordEventInputSchema", () => {
  it("rejects register events and unknown kinds", () => {
    expect(recordEventInputSchema.safeParse({ type: "register" }).success).toBe(false);
    expect(recordEventInputSchema.safeParse({ type: "dispose" }).success).toBe(false);
  });

  it("does not let a maintenance record retire an asset", () => {
    expect(
      recordEventInputSchema.safeParse({ type: "maintain", kind: "repair", summary: "x", statusAfter: "retired", conditionAfter: "good" }).success,
    ).toBe(false);
  });
});
