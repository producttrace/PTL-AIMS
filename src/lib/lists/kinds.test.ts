import { describe, expect, it } from "vitest";
import { coreFieldsSchema } from "@/lib/assets/core";
import { addListEntrySchema } from "./kinds";

describe("addListEntrySchema", () => {
  it("trims names and accepts both kinds", () => {
    expect(addListEntrySchema.parse({ kind: "department", name: "  Finance " })).toEqual({ kind: "department", name: "Finance" });
    expect(addListEntrySchema.parse({ kind: "location", name: "Head Office, Room 210" }).name).toBe("Head Office, Room 210");
  });

  it("rejects blank names, unknown kinds and over-long names", () => {
    expect(addListEntrySchema.safeParse({ kind: "department", name: "   " }).success).toBe(false);
    expect(addListEntrySchema.safeParse({ kind: "custodian", name: "Grace" }).success).toBe(false);
    expect(addListEntrySchema.safeParse({ kind: "department", name: "x".repeat(121) }).success).toBe(false);
    expect(addListEntrySchema.safeParse({ kind: "location", name: "x".repeat(160) }).success).toBe(true);
  });
});

describe("coreFieldsSchema department and location", () => {
  const base = { name: "Chair", category: "Furniture", condition: "good", status: "active" };

  it("requires list ids, not free text", () => {
    const result = coreFieldsSchema.safeParse({ ...base, departmentId: "ICT", homeLocationId: "" });
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["departmentId", "homeLocationId"]));
  });

  it("accepts uuids from the lists", () => {
    const ok = coreFieldsSchema.safeParse({
      ...base,
      departmentId: "6f1c1f3e-8a51-4c43-9d6c-0f3d1d7b9a11",
      homeLocationId: "0b7f6a52-2f0e-4f5a-8a7e-5c4c1e2d3b44",
    });
    expect(ok.success).toBe(true);
  });
});
