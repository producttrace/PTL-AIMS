import { asc, inArray } from "drizzle-orm";
import QRCode from "qrcode";
import { z } from "zod";
import { assets } from "@/db/schema";
import type { Database } from "@/db/types";
import { parseAssetId } from "@/lib/asset-id";
import { assetScanUrl } from "@/lib/scan-url";

/*
 * QR labels (CLAUDE.md, QR label; DESIGN.md, QR label). Each label carries the
 * QR code for APP_URL/a/<Asset ID>, the Asset ID and the asset name. Nothing
 * else goes into the code.
 */

export const MAX_LABELS_PER_PRINT = 100;

/** The ?id=AST-000001&id=AST-000002 list on the print page. Unknown forms are dropped, order kept, no repeats. */
export const labelIdsSchema = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((raw) => {
    const list = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
    const ids = list.flatMap((item) => item.split(",")).map((item) => parseAssetId(item));
    return [...new Set(ids.filter((id): id is string => id !== null))];
  })
  .pipe(z.array(z.string()).max(MAX_LABELS_PER_PRINT, `Print at most ${MAX_LABELS_PER_PRINT} labels at a time`));

/** QR modules as one SVG path in a size × size grid, with the 4-module quiet zone the QR spec asks for. */
export type QrPath = { size: number; path: string };

export const QR_QUIET_ZONE = 4;

/**
 * Draws a QR code as a single SVG path (no innerHTML needed). Error
 * correction "M" survives a scuffed sticker while keeping modules large
 * enough to scan at 50 × 30 mm.
 */
export function qrPath(text: string): QrPath {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const parts: string[] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.modules.get(row, col)) parts.push(`M${col + QR_QUIET_ZONE} ${row + QR_QUIET_ZONE}h1v1h-1z`);
    }
  }
  return { size: n + QR_QUIET_ZONE * 2, path: parts.join("") };
}

export type Label = { assetId: string; name: string; url: string; qr: QrPath };

/** Labels for the requested assets, in the order asked. IDs that do not exist are left out. */
export async function getLabels(db: Database, appUrl: string, assetIds: readonly string[]): Promise<Label[]> {
  if (!assetIds.length) return [];
  const rows = await db
    .select({ assetId: assets.assetId, name: assets.name })
    .from(assets)
    .where(inArray(assets.assetId, [...assetIds]))
    .orderBy(asc(assets.assetNumber));
  const byId = new Map(rows.map((row) => [row.assetId, row]));
  return assetIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    const url = assetScanUrl(appUrl, row.assetId);
    return [{ assetId: row.assetId, name: row.name, url, qr: qrPath(url) }];
  });
}
