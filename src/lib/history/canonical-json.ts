/**
 * Canonical JSON: object keys sorted, no whitespace, undefined properties
 * dropped. The same value always serialises to the same string, so hashes of
 * events are reproducible (CLAUDE.md, History). Client-safe.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new TypeError("Canonical JSON cannot represent NaN or Infinity");
    }
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : sortValue(item)));

  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    const item = (value as Record<string, unknown>)[key];
    if (item !== undefined) out[key] = sortValue(item);
  }
  return out;
}
