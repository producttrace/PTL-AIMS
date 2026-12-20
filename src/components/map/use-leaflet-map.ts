"use client";

import { useEffect, useState, type RefObject } from "react";
import type * as Leaflet from "leaflet";
import { MAP_TILES, type Coordinates } from "@/lib/geo/position";

export type LeafletApi = typeof Leaflet;
export type LoadedMap = { L: LeafletApi; map: Leaflet.Map };

/**
 * Creates a Leaflet map in `ref` once the browser has loaded it. Leaflet
 * touches `window` on import, so it is loaded here, never on the server.
 * The map follows its container's size (sheets and dialogs animate in).
 */
export function useLeafletMap(ref: RefObject<HTMLDivElement | null>, center: Coordinates, zoom: number): LoadedMap | null {
  const [loaded, setLoaded] = useState<LoadedMap | null>(null);
  // The first center and zoom only; later changes are the caller's to apply.
  const [initial] = useState({ center, zoom });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let map: Leaflet.Map | null = null;
    let observer: ResizeObserver | null = null;

    import("leaflet").then((mod) => {
      const L = ((mod as unknown as { default?: LeafletApi }).default ?? mod) as LeafletApi;
      if (cancelled || !el.isConnected) return;
      map = L.map(el, {
        center: [initial.center.lat, initial.center.lng],
        zoom: initial.zoom,
        // Scrolling the page must not zoom the map; pinch and the buttons still do.
        scrollWheelZoom: false,
      });
      L.tileLayer(MAP_TILES.url, { attribution: MAP_TILES.attribution, maxZoom: MAP_TILES.maxZoom }).addTo(map);
      const m = map;
      observer = new ResizeObserver(() => m.invalidateSize());
      observer.observe(el);
      setLoaded({ L, map });
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
      setLoaded(null);
    };
  }, [ref, initial]);

  return loaded;
}

const PIN_SVG =
  '<svg viewBox="0 0 24 32" width="28" height="36" aria-hidden="true"><path d="M12 1C6 1 1.5 5.4 1.5 11.2 1.5 18.6 12 31 12 31s10.5-12.4 10.5-19.8C22.5 5.4 18 1 12 1z"/><circle cx="12" cy="11.5" r="4"/></svg>';

/** A pin marker icon. "asset" is the asset's own pin, "site" a location's pin, "home" its home site. */
export function pinIcon(L: LeafletApi, kind: "asset" | "site" | "home"): Leaflet.DivIcon {
  return L.divIcon({
    className: kind === "asset" ? "ptl-map-pin" : `ptl-map-pin ptl-map-pin--${kind}`,
    html: PIN_SVG,
    iconSize: [28, 36],
    iconAnchor: [14, 35],
    popupAnchor: [0, -32],
  });
}
