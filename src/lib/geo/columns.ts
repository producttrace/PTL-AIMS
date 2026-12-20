import type { Position } from "./position";

/** The asset columns that hold its last known position. Null clears them all. */
export function positionColumns(position: Position | null, recordedAt: Date) {
  return {
    latitude: position?.lat ?? null,
    longitude: position?.lng ?? null,
    positionAccuracyM: position?.accuracyM ?? null,
    positionSource: position?.source ?? null,
    positionRecordedAt: position ? recordedAt : null,
  };
}

/** Reads the position columns back, or null when the asset has no pin. */
export function positionFromColumns(row: {
  latitude: number | null;
  longitude: number | null;
  positionAccuracyM: number | null;
  positionSource: string | null;
  positionRecordedAt: Date | null;
}): (Position & { recordedAt: Date | null }) | null {
  if (row.latitude === null || row.longitude === null) return null;
  return {
    lat: row.latitude,
    lng: row.longitude,
    ...(row.positionAccuracyM !== null ? { accuracyM: row.positionAccuracyM } : {}),
    source: row.positionSource === "device" ? "device" : "map",
    recordedAt: row.positionRecordedAt,
  };
}
