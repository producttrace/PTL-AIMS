import { describe, expect, it } from "vitest";
import { toEventViews, type EventRecord } from "./view";

const at = (iso: string) => new Date(iso);
const events: EventRecord[] = [
  {
    id: "e1",
    sequence: 1,
    type: "register",
    payload: {
      templateName: "IT equipment",
      templateVersion: 1,
      core: { name: "HP EliteBook", homeLocation: "Room 304", custodianContact: "+254 700 000 000" },
      values: { purchase_cost: 189500, serial_number: "5CG3281KQZ" },
    },
    actorName: "Amina Admin",
    occurredAt: at("2025-03-17T07:00:00Z"),
    hash: "a".repeat(64),
  },
  {
    id: "e2",
    sequence: 2,
    type: "maintain",
    payload: {
      kind: "repair",
      summary: "Replaced battery",
      cost: 8500,
      changes: { status: { from: "in_maintenance", to: "active" } },
    },
    actorName: "Tabitha Technician",
    occurredAt: at("2026-02-10T09:00:00Z"),
    hash: "b".repeat(64),
  },
];

const text = (value: unknown) => JSON.stringify(value);

describe("toEventViews", () => {
  it("gives the public no history at all", () => {
    expect(toEventViews(events, "public")).toEqual([]);
  });

  it("lists events newest first", () => {
    expect(toEventViews(events, "staff").map((e) => e.sequence)).toEqual([2, 1]);
  });

  it("hides maintenance costs from technicians but shows them to staff and admin", () => {
    expect(text(toEventViews(events, "technician"))).not.toContain("8,500");
    expect(text(toEventViews(events, "staff"))).toContain("KES 8,500");
    expect(text(toEventViews(events, "admin"))).toContain("KES 8,500");
  });

  it("never sends template values from the register payload, for any role", () => {
    for (const viewer of ["technician", "staff", "admin"] as const) {
      const out = text(toEventViews(events, viewer));
      expect(out).not.toContain("189500");
      expect(out).not.toContain("189,500");
      expect(out).not.toContain("5CG3281KQZ");
    }
  });

  it("describes changes in words", () => {
    const [maintain] = toEventViews(events, "technician");
    expect(maintain.title).toBe("Repair");
    expect(maintain.details).toContainEqual({ label: "Status", value: "In maintenance → In use" });
  });

  it("shows where a verify or move was pinned, to signed-in roles only", () => {
    const pinned: EventRecord = {
      id: "e3",
      sequence: 3,
      type: "verify",
      payload: { location: "Room 304", condition: "good", position: { lat: -1.298547, lng: 36.814921, accuracyM: 9, source: "device" }, changes: {} },
      actorName: "Tabitha Technician",
      occurredAt: at("2026-11-28T07:50:00Z"),
      hash: "c".repeat(64),
    };
    const [verify] = toEventViews([...events, pinned], "technician");
    expect(verify.details).toContainEqual({ label: "Pinned at", value: "-1.298547, 36.814921 · Device GPS, ±9 m" });
    expect(toEventViews([pinned], "public")).toEqual([]);
  });
});
