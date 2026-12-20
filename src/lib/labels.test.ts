import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { labelIdsSchema, MAX_LABELS_PER_PRINT, QR_QUIET_ZONE, qrPath } from "./labels";

describe("labelIdsSchema", () => {
  it("reads one id, repeated ids or a comma list, canonicalised, in order, without repeats", () => {
    expect(labelIdsSchema.parse("AST-000001")).toEqual(["AST-000001"]);
    expect(labelIdsSchema.parse(["AST-000002", "ast-000001", "AST-000002"])).toEqual(["AST-000002", "AST-000001"]);
    expect(labelIdsSchema.parse("AST-000003,AST-000001")).toEqual(["AST-000003", "AST-000001"]);
    expect(labelIdsSchema.parse(undefined)).toEqual([]);
  });

  it("drops anything that is not an Asset ID", () => {
    expect(labelIdsSchema.parse(["1", "AST-000000", "<script>", "AST-000004"])).toEqual(["AST-000004"]);
  });

  it("caps a single print run", () => {
    const many = Array.from({ length: MAX_LABELS_PER_PRINT + 1 }, (_, i) => `AST-${String(i + 1).padStart(6, "0")}`);
    expect(labelIdsSchema.safeParse(many).success).toBe(false);
  });
});

describe("qrPath", () => {
  const url = "https://aims.example.com/a/AST-000001";

  it("draws every dark module, offset by the quiet zone", () => {
    const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
    const { size, path } = qrPath(url);
    expect(size).toBe(qr.modules.size + 2 * QR_QUIET_ZONE);
    let dark = 0;
    for (let r = 0; r < qr.modules.size; r++) for (let c = 0; c < qr.modules.size; c++) if (qr.modules.get(r, c)) dark++;
    expect(path.match(/M/g)?.length).toBe(dark);
    // The top-left finder pattern starts right after the quiet zone.
    expect(path.startsWith(`M${QR_QUIET_ZONE} ${QR_QUIET_ZONE}h1v1h-1z`)).toBe(true);
  });

  it("is deterministic, so reprinting a label gives the same code", () => {
    expect(qrPath(url)).toEqual(qrPath(url));
  });
});
