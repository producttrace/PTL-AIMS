import { describe, expect, it } from "vitest";
import { hasRole, roleSchema } from "./roles";

describe("roles", () => {
  it("accepts only the three stored roles", () => {
    expect(roleSchema.safeParse("admin").success).toBe(true);
    expect(roleSchema.safeParse("staff").success).toBe(true);
    expect(roleSchema.safeParse("technician").success).toBe(true);
    expect(roleSchema.safeParse("public").success).toBe(false);
    expect(roleSchema.safeParse("superuser").success).toBe(false);
  });

  it("checks a viewer against an allowed list", () => {
    expect(hasRole("admin", ["admin", "staff"])).toBe(true);
    expect(hasRole("technician", ["admin", "staff"])).toBe(false);
    expect(hasRole("public", ["admin", "staff", "technician"])).toBe(false);
  });
});
