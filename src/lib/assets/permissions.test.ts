import { describe, expect, it } from "vitest";
import { canRegisterAssets } from "./permissions";

describe("canRegisterAssets", () => {
  it("allows admin and staff only", () => {
    expect(canRegisterAssets("admin")).toBe(true);
    expect(canRegisterAssets("staff")).toBe(true);
    expect(canRegisterAssets("technician")).toBe(false);
    expect(canRegisterAssets("public")).toBe(false);
  });
});
