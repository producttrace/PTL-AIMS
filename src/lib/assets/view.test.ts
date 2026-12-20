import { describe, expect, it } from "vitest";
import type { FieldDefinition } from "@/lib/templates/fields";
import { toAssetView, toMapView, type AssetRecord } from "./view";

const fields: FieldDefinition[] = [
  { key: "make", label: "Make", type: "text", required: true, options: [], helpText: "", visibility: "public" },
  { key: "serial_number", label: "Serial number", type: "text", required: true, options: [], helpText: "", visibility: "technician" },
  { key: "purchase_cost", label: "Purchase cost", type: "number", required: false, options: [], helpText: "", visibility: "staff" },
  { key: "notes", label: "Notes", type: "text", required: false, options: [], helpText: "", visibility: "staff" },
];

const asset: AssetRecord = {
  assetId: "AST-000001",
  name: "HP EliteBook 840 G10",
  category: "IT equipment",
  condition: "good",
  status: "active",
  department: "ICT",
  homeLocation: "Head Office, Room 304",
  currentLocation: "Head Office, Room 304",
  custodianName: "Grace Wanjiru",
  custodianContact: "+254 712 000 101",
  acquisitionDate: "2025-03-14",
  templateValues: { make: "HP", serial_number: "5CG3281KQZ", purchase_cost: 189500 },
  createdAt: new Date("2026-12-20T09:00:00Z"),
  lastVerifiedAt: new Date("2026-12-20T10:00:00Z"),
  position: { lat: -1.298531, lng: 36.814911, accuracyM: 8, source: "device", recordedAt: new Date("2026-12-20T10:00:00Z") },
  currentSite: { lat: -1.2985, lng: 36.8149 },
  homeSite: { lat: -1.2985, lng: 36.8149 },
};

const keys = (view: ReturnType<typeof toAssetView>) => view.fields.map((f) => f.key);
/** Everything that would be sent to the browser, as text. */
const serialised = (view: ReturnType<typeof toAssetView>) => JSON.stringify(view);

describe("toAssetView", () => {
  it("public: identity and public fields only, no location, custodian, money or history", () => {
    const view = toAssetView(asset, fields, "public");
    expect(view).toMatchObject({ assetId: "AST-000001", name: asset.name, category: "IT equipment", status: "active", department: "ICT" });
    expect(keys(view)).toEqual(["make"]);
    expect(view.location).toBeUndefined();
    expect(view.custodian).toBeUndefined();
    expect(view.acquisitionDate).toBeUndefined();
    expect(view.canSeeHistory).toBe(false);
    expect(view.registeredAt).toBeUndefined();
    expect(view.lastVerifiedAt).toEqual(asset.lastVerifiedAt);
    const text = serialised(view);
    for (const secret of ["Room 304", "Grace", "+254", "5CG3281KQZ", "189500", "-1.29", "36.81", "lat", "accuracy"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("technician: adds location, custodian name and contact, and technician fields, but no money", () => {
    const view = toAssetView(asset, fields, "technician");
    expect(keys(view)).toEqual(["make", "serial_number"]);
    expect(view.location).toMatchObject({ home: asset.homeLocation, current: asset.currentLocation });
    expect(view.location?.map).toMatchObject({ point: { lat: -1.298531, lng: 36.814911 }, kind: "asset", accuracyM: 8 });
    expect(view.custodian).toEqual({ name: "Grace Wanjiru", contact: "+254 712 000 101" });
    expect(view.canSeeHistory).toBe(true);
    expect(view.acquisitionDate).toBeUndefined();
    expect(serialised(view)).not.toContain("189500");
  });

  it.each(["staff", "admin"] as const)("%s: sees everything", (role) => {
    const view = toAssetView(asset, fields, role);
    expect(keys(view)).toEqual(["make", "serial_number", "purchase_cost", "notes"]);
    expect(view.custodian).toEqual({ name: "Grace Wanjiru", contact: "+254 712 000 101" });
    expect(view.acquisitionDate).toBe("2025-03-14");
    expect(view.fields.find((f) => f.key === "notes")?.value).toBeNull();
  });

  it("maps the asset's own pin first, then its current site's pin, then nothing", () => {
    expect(toMapView(asset)).toMatchObject({ kind: "asset", point: { lat: -1.298531, lng: 36.814911 } });
    expect(toMapView(asset)?.home).toBeUndefined();
    const kisumu = { lat: -0.1022, lng: 34.7617 };
    expect(toMapView({ position: null, currentSite: kisumu, homeSite: asset.homeSite })).toEqual({
      kind: "site",
      point: kisumu,
      home: asset.homeSite,
    });
    expect(toMapView({ position: null, currentSite: null, homeSite: null })).toBeNull();
    const view = toAssetView({ ...asset, position: null, currentSite: null }, fields, "technician");
    expect(view.location?.map).toBeUndefined();
  });

  it("follows the template's field order", () => {
    const reordered = [fields[2], fields[0], fields[1]];
    expect(keys(toAssetView(asset, reordered, "admin"))).toEqual(["purchase_cost", "make", "serial_number"]);
  });
});
