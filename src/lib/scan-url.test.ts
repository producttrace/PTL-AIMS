import { describe, expect, it } from "vitest";
import { assetIdFromScan, assetScanPath, assetScanUrl } from "./scan-url";

describe("assetScanUrl", () => {
  it("is APP_URL + /a/ + Asset ID and nothing else", () => {
    expect(assetScanUrl("https://aims.example.com", "AST-000001")).toBe("https://aims.example.com/a/AST-000001");
    expect(assetScanUrl("https://aims.example.com/", "AST-000042")).toBe("https://aims.example.com/a/AST-000042");
    expect(assetScanUrl("http://localhost:3002", "AST-000001")).toBe("http://localhost:3002/a/AST-000001");
  });

  it("drops any query or fragment on APP_URL so nothing else ends up in the QR", () => {
    expect(assetScanUrl("https://aims.example.com/?utm=x#y", "AST-000001")).toBe("https://aims.example.com/a/AST-000001");
  });

  it("refuses anything that is not a canonical Asset ID", () => {
    for (const bad of ["ast-000001", "AST-1", "1", "AST-000001/../admin", "550e8400-e29b-41d4-a716-446655440000"]) {
      expect(() => assetScanPath(bad)).toThrow(RangeError);
      expect(() => assetScanUrl("https://aims.example.com", bad)).toThrow(RangeError);
    }
  });

  it("refuses a non-web APP_URL", () => {
    expect(() => assetScanUrl("javascript:alert(1)", "AST-000001")).toThrow(RangeError);
  });
});

describe("assetIdFromScan", () => {
  it("reads label URLs from this or another environment", () => {
    expect(assetIdFromScan("https://aims.example.com/a/AST-000001")).toBe("AST-000001");
    expect(assetIdFromScan("http://localhost:3000/a/AST-000007/")).toBe("AST-000007");
    expect(assetIdFromScan("https://tunnel.example.dev/a/ast-000003?x=1")).toBe("AST-000003");
  });

  it("reads a bare Asset ID", () => {
    expect(assetIdFromScan(" AST-000001 ")).toBe("AST-000001");
  });

  it("rejects QR codes that are not asset labels", () => {
    for (const other of [
      "https://example.com/",
      "https://example.com/a/",
      "https://example.com/a/AST-000001/edit",
      "https://example.com/b/AST-000001",
      "javascript:alert('/a/AST-000001')",
      "WIFI:S:office;T:WPA;P:secret;;",
      "AST-000000",
      "",
    ]) {
      expect(assetIdFromScan(other)).toBeNull();
    }
  });
});
