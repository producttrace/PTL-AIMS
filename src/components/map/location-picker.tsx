"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { CircleAlert, Crosshair, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_MAP_CENTER,
  describePosition,
  distanceMetres,
  formatCoordinates,
  formatDistance,
  roundCoordinate,
  type Coordinates,
  type Position,
} from "@/lib/geo/position";
import { cn } from "@/lib/utils";
import { pinIcon, useLeafletMap } from "./use-leaflet-map";

type Props = {
  id: string;
  value: Position | null;
  onChange: (value: Position | null) => void;
  /** The chosen location's own pin, if it has one: the map starts there and shows it for reference. */
  site?: { name: string; coordinates: Coordinates } | null;
  /** Where to start when there is no value and no site pin, such as the asset's last known spot. */
  fallbackCenter?: Coordinates | null;
  /** "position" for an asset (GPS or a hand-placed pin); "site" for a location on the list (hand-placed only, no GPS details). */
  mode?: "position" | "site";
  /** Ask the device for its location as soon as the map opens (the user just tapped "Use my location" to open it). */
  autoLocate?: boolean;
  className?: string;
};

type Locate = { state: "idle" } | { state: "locating" } | { state: "error"; message: string };

/**
 * Pins a position: "Use my location" asks the device's GPS, and the pin can
 * then be dragged, or the map tapped, to put it exactly where the asset is.
 */
export function LocationPicker({ id, value, onChange, site, fallbackCenter, mode = "position", autoLocate = false, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const start = value ?? site?.coordinates ?? fallbackCenter ?? DEFAULT_MAP_CENTER;
  const loaded = useLeafletMap(ref, start, value ? 17 : site || fallbackCenter ? 15 : 11);
  const [locate, setLocate] = useState<Locate>({ state: "idle" });
  // Leaflet handlers outlive renders; read the latest callback through a ref.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Tapping the map places (or moves) the pin there.
  useEffect(() => {
    if (!loaded) return;
    const handler = (e: Leaflet.LeafletMouseEvent) =>
      onChangeRef.current({ lat: roundCoordinate(e.latlng.lat), lng: roundCoordinate(e.latlng.lng), source: "map" });
    loaded.map.on("click", handler);
    return () => {
      loaded.map.off("click", handler);
    };
  }, [loaded]);

  // The chosen location's pin, for reference. Pan to it while nothing is pinned yet.
  const siteLat = site?.coordinates.lat;
  const siteLng = site?.coordinates.lng;
  const siteName = site?.name;
  const hasValue = value !== null;
  useEffect(() => {
    if (!loaded || siteLat === undefined || siteLng === undefined || mode === "site") return;
    const { L, map } = loaded;
    const marker = L.marker([siteLat, siteLng], { icon: pinIcon(L, "site"), title: siteName, keyboard: false, interactive: false }).addTo(map);
    if (!hasValue) map.setView([siteLat, siteLng], Math.max(map.getZoom(), 15));
    return () => {
      marker.remove();
    };
  }, [loaded, siteLat, siteLng, siteName, mode, hasValue]);

  // The pin itself, draggable, with the GPS accuracy ring.
  useEffect(() => {
    if (!loaded || !value) return;
    const { L, map } = loaded;
    const at: Leaflet.LatLngTuple = [value.lat, value.lng];
    const layers: Leaflet.Layer[] = [];
    if (value.accuracyM) layers.push(L.circle(at, { radius: value.accuracyM, className: "ptl-map-accuracy", interactive: false }));
    const marker = L.marker(at, { icon: pinIcon(L, mode === "site" ? "site" : "asset"), draggable: true, title: "Drag to adjust", autoPan: true });
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      onChangeRef.current({ lat: roundCoordinate(p.lat), lng: roundCoordinate(p.lng), source: "map" });
    });
    layers.push(marker);
    for (const layer of layers) layer.addTo(map);
    if (!map.getBounds().pad(-0.1).contains(at)) map.panTo(at);
    return () => {
      for (const layer of layers) layer.remove();
    };
  }, [loaded, value, mode]);

  const locateDevice = () => {
    if (!("geolocation" in navigator)) {
      setLocate({ state: "error", message: "This browser can't share its location. Tap the map to place the pin instead." });
      return;
    }
    if (!window.isSecureContext) {
      setLocate({ state: "error", message: "Location needs a secure (https) connection. Tap the map to place the pin instead." });
      return;
    }
    setLocate({ state: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next: Position = {
          lat: roundCoordinate(pos.coords.latitude),
          lng: roundCoordinate(pos.coords.longitude),
          accuracyM: Math.round(pos.coords.accuracy),
          source: "device",
        };
        setLocate({ state: "idle" });
        onChangeRef.current(mode === "site" ? { lat: next.lat, lng: next.lng, source: "map" } : next);
        loaded?.map.setView([next.lat, next.lng], 18);
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location access is blocked for this site. Allow it in the browser's site settings, or tap the map to place the pin."
            : error.code === error.TIMEOUT
              ? "Couldn't get a GPS fix in time. Try again near a window or outdoors, or tap the map to place the pin."
              : "Your location isn't available right now. Tap the map to place the pin.";
        setLocate({ state: "error", message });
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  };

  // Once the map is ready, so the fix can centre it.
  const autoLocated = useRef(false);
  useEffect(() => {
    if (!autoLocate || !loaded || autoLocated.current) return;
    autoLocated.current = true;
    locateDevice();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when the map first loads
  }, [autoLocate, loaded]);

  const fromSite = value && site && mode === "position" ? distanceMetres(value, site.coordinates) : null;
  const helpId = `${id}-map-help`;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="lg" className="h-11 flex-1 sm:flex-none" onClick={locateDevice} disabled={locate.state === "locating"}>
          {locate.state === "locating" ? <Loader2 className="animate-spin" /> : <Crosshair />}
          {locate.state === "locating" ? "Finding you…" : "Use my location"}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" size="lg" className="h-11" onClick={() => onChange(null)}>
            <X /> Remove pin
          </Button>
        ) : null}
      </div>
      <p id={helpId} className="text-xs text-muted-foreground">
        {mode === "site"
          ? "Use your location if you are at the site, or tap the map where it is. Drag the pin to fine-tune."
          : "Your browser will ask to share your location. It is used only to pin this asset and is kept in its history. You can also tap the map, and drag the pin to fine-tune."}
      </p>
      {locate.state === "error" ? (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-state-caution/10 px-3 py-2 text-sm text-state-caution">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {locate.message}
        </p>
      ) : null}
      <div
        ref={ref}
        id={id}
        role="application"
        aria-label="Map. Tap to place the pin; drag the pin to adjust."
        aria-describedby={helpId}
        className="isolate h-64 w-full overflow-hidden rounded-lg border border-border bg-muted"
      />
      <p className="text-sm" aria-live="polite">
        {value ? (
          <>
            <span className="font-mono text-xs">{formatCoordinates(value)}</span>
            {mode === "position" ? <span className="text-muted-foreground"> · {describePosition(value)}</span> : null}
            {fromSite !== null ? (
              <span className="block text-xs text-muted-foreground">
                {formatDistance(fromSite)} from the {site!.name} pin
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-muted-foreground">Not pinned yet.{mode === "position" ? " Optional, but it tells technicians exactly where to go." : ""}</span>
        )}
      </p>
    </div>
  );
}
