import { describe, expect, it } from "vitest";
import { formatAssetId, isAssetId, normalizeAssetIdInput, parseAssetId } from "./asset-id";

describe("formatAssetId", () => {
  it("zero-pads to six digits", () => {
    expect(formatAssetId(1)).toBe("AST-000001");
    expect(formatAssetId(42)).toBe("AST-000042");
    expect(formatAssetId(999_999)).toBe("AST-999999");
  });

  it("grows past six digits instead of wrapping or truncating", () => {
    expect(formatAssetId(1_000_000)).toBe("AST-1000000");
  });

  it("rejects numbers a sequence would never produce", () => {
    for (const bad of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => formatAssetId(bad)).toThrow(RangeError);
    }
  });

  it("is a one-to-one mapping, so IDs are never reused", () => {
    const ids = new Set(Array.from({ length: 2000 }, (_, i) => formatAssetId(i + 1)));
    expect(ids.size).toBe(2000);
  });
});

describe("isAssetId / parseAssetId", () => {
  it("accepts canonical IDs", () => {
    expect(isAssetId("AST-000001")).toBe(true);
    expect(isAssetId("AST-1000000")).toBe(true);
  });

  it("rejects malformed IDs", () => {
    for (const bad of ["AST-1", "AST-000000", "AST-0000001", "ast-000001", "AST000001", "XYZ-000001", ""]) {
      expect(isAssetId(bad)).toBe(false);
    }
  });

  it("normalises user input", () => {
    expect(parseAssetId("  ast-000123 ")).toBe("AST-000123");
    expect(parseAssetId("laptop")).toBeNull();
  });
});

describe("normalizeAssetIdInput", () => {
  it("accepts the forms a technician might type", () => {
    for (const input of ["AST-000001", "ast-000001", " AST-1 ", "AST 1", "ast1", "000001", "1"]) {
      expect(normalizeAssetIdInput(input)).toBe("AST-000001");
    }
    expect(normalizeAssetIdInput("1000000")).toBe("AST-1000000");
  });

  it("rejects anything else", () => {
    for (const input of ["", "AST-", "0", "AST-000000", "-1", "1.5", "AST-12a", "SELECT 1", "https://x/a/AST-000001"]) {
      expect(normalizeAssetIdInput(input)).toBeNull();
    }
  });
});
