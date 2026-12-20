/**
 * Permanent Asset IDs (CLAUDE.md, Asset IDs).
 *
 * The number comes from the Postgres sequence `asset_id_seq`, drawn inside the
 * transaction that creates the asset. This module only formats and parses: it
 * never invents a number. IDs are never reused or edited; a database trigger
 * rejects any update to them.
 */

export const ASSET_ID_PREFIX = "AST-";
const MIN_DIGITS = 6;
const ASSET_ID_PATTERN = /^AST-(\d{6,})$/;

/** Formats a sequence number as an Asset ID: 1 → "AST-000001". */
export function formatAssetId(sequenceNumber: number): string {
  if (!Number.isSafeInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new RangeError(`Asset sequence numbers start at 1, got ${sequenceNumber}`);
  }
  return ASSET_ID_PREFIX + String(sequenceNumber).padStart(MIN_DIGITS, "0");
}

/** True for a well-formed Asset ID such as "AST-000001". */
export function isAssetId(value: string): boolean {
  const match = ASSET_ID_PATTERN.exec(value);
  // Reject "AST-000000" and over-padded forms such as "AST-0000001".
  return match !== null && formatAssetIdSafe(Number(match[1])) === value;
}

/**
 * Reads an Asset ID from user input (a URL segment, a search box). Accepts
 * lower case and surrounding spaces; returns the canonical form or null.
 */
export function parseAssetId(input: string): string | null {
  const candidate = input.trim().toUpperCase();
  return isAssetId(candidate) ? candidate : null;
}

function formatAssetIdSafe(n: number): string | null {
  return Number.isSafeInteger(n) && n >= 1 ? formatAssetId(n) : null;
}

/**
 * Reads an Asset ID typed by a person looking an asset up: "AST-000001",
 * "ast-1", "AST 42", "000001" or just "1". Returns the canonical form, or
 * null when the input is not a plausible Asset ID.
 */
export function normalizeAssetIdInput(input: string): string | null {
  const match = /^(?:AST[-\s]?)?(\d{1,15})$/.exec(input.trim().toUpperCase());
  if (!match) return null;
  return formatAssetIdSafe(Number(match[1]));
}
