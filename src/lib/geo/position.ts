import { z } from "zod";

/*
 * Geo-referencing (CLAUDE.md, Location and maps). A position is a point on
 * the map: latitude and longitude in decimal degrees (WGS 84), how sure the
 * device was (accuracy radius in metres), and whether it came from the
 * device's GPS or from someone placing the pin by hand. Positions are
 * technician-and-up data, exactly like the location names they refine.
 * Client-safe: no server imports.
 */

export const POSITION_SOURCES = ["device", "map"] as const;
export type PositionSource = (typeof POSITION_SOURCES)[number];

export type Position = {
  lat: number;
  lng: number;
  /** Radius in metres the device reported, when it came from GPS. */
  accuracyM?: number;
  source: PositionSource;
};

/** Six decimal places is about 11 cm: more precision than any phone has, and stable in the hash. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export const positionSchema = z
  .object({
    lat: z.number({ error: "Latitude must be a number" }).min(-90).max(90),
    lng: z.number({ error: "Longitude must be a number" }).min(-180).max(180),
    accuracyM: z.number().min(0).max(100_000).optional(),
    source: z.enum(POSITION_SOURCES),
  })
  .transform(
    (p): Position => ({
      lat: roundCoordinate(p.lat),
      lng: roundCoordinate(p.lng),
      ...(p.accuracyM !== undefined ? { accuracyM: Math.round(p.accuracyM) } : {}),
      source: p.source,
    }),
  );

/** A site's coordinates on the managed locations list. No accuracy or source: someone placed it. */
export const coordinatesSchema = z
  .object({
    lat: z.number({ error: "Latitude must be a number" }).min(-90).max(90),
    lng: z.number({ error: "Longitude must be a number" }).min(-180).max(180),
  })
  .transform((p) => ({ lat: roundCoordinate(p.lat), lng: roundCoordinate(p.lng) }));

export type Coordinates = { lat: number; lng: number };

/** "-1.298530, 36.814900". Fixed decimals so it reads and copies cleanly. */
export function formatCoordinates({ lat, lng }: Coordinates): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

/** "±8 m", "±1.2 km". */
export function formatAccuracy(metres: number): string {
  return metres < 1000 ? `±${Math.round(metres)} m` : `±${(metres / 1000).toFixed(1)} km`;
}

/** "Device GPS, ±8 m" or "Placed on the map". */
export function describePosition(position: Pick<Position, "source" | "accuracyM">): string {
  if (position.source === "map") return "Placed on the map";
  return position.accuracyM !== undefined ? `Device GPS, ${formatAccuracy(position.accuracyM)}` : "Device GPS";
}

/**
 * A link that opens turn-by-turn directions in the phone's maps app (Google
 * Maps on Android, the Google Maps app or web on iOS and desktop).
 */
export function directionsUrl({ lat, lng }: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Great-circle distance in metres (haversine). */
export function distanceMetres(a: Coordinates, b: Coordinates): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "350 m", "12.4 km". */
export function formatDistance(metres: number): string {
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** Reads a position back out of an event payload, or null if it has none or it is malformed. */
export function positionFromPayload(value: unknown): Position | null {
  const parsed = positionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Map tiles. OSM's public tiles suit a demo; set NEXT_PUBLIC_MAP_TILE_URL to a provider for production. */
export const MAP_TILES = {
  url: process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};

/** Where a map opens when there is nothing to show yet: central Nairobi. */
export const DEFAULT_MAP_CENTER: Coordinates = { lat: -1.286389, lng: 36.817223 };
