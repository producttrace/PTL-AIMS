import { parseAssetId } from "@/lib/asset-id";

/*
 * The stable URL a QR label encodes (CLAUDE.md, Asset IDs): APP_URL + "/a/" +
 * Asset ID, and nothing else. Client-safe: the in-app scanner uses
 * assetIdFromScan to read labels back.
 */

/** The in-app path of an asset's scan profile: "/a/AST-000001". */
export function assetScanPath(assetId: string): string {
  const canonical = parseAssetId(assetId);
  if (!canonical || canonical !== assetId) throw new RangeError(`Not a canonical Asset ID: ${assetId}`);
  return `/a/${canonical}`;
}

/** The full URL printed in the QR code, e.g. "https://aims.example.com/a/AST-000001". */
export function assetScanUrl(appUrl: string, assetId: string): string {
  const base = new URL(appUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") throw new RangeError(`APP_URL must be http(s): ${appUrl}`);
  return base.origin + base.pathname.replace(/\/+$/, "") + assetScanPath(assetId);
}

const SCAN_PATH = /\/a\/([^/?#]+)\/?$/;

/**
 * Reads the Asset ID out of what a scanner decoded: a label URL (from any
 * host, since labels printed for another environment still name the same
 * asset) or a bare Asset ID. Returns null for anything else. The caller
 * navigates to the in-app path; it never follows the scanned URL itself.
 */
export function assetIdFromScan(decoded: string): string | null {
  const text = decoded.trim();
  const bare = parseAssetId(text);
  if (bare) return bare;

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const match = SCAN_PATH.exec(url.pathname);
  return match ? parseAssetId(decodeURIComponent(match[1])) : null;
}
