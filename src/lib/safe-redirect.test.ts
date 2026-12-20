import { describe, expect, it } from "vitest";
import { safeCallbackPath } from "./safe-redirect";

describe("safeCallbackPath", () => {
  it("keeps same-site paths", () => {
    expect(safeCallbackPath("/a/AST-000001")).toBe("/a/AST-000001");
    expect(safeCallbackPath("/assets?q=hp")).toBe("/assets?q=hp");
  });

  it("falls back for anything that could leave the site", () => {
    for (const bad of [
      "https://evil.example/a/AST-000001",
      "//evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      "a/AST-000001",
      "/\tevil",
      "",
      undefined,
      null,
      42,
      "/" + "x".repeat(600),
    ]) {
      expect(safeCallbackPath(bad)).toBe("/assets");
    }
  });

  it("uses the given fallback", () => {
    expect(safeCallbackPath("//evil.example", "/")).toBe("/");
  });
});
