"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";
import { Navigation } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import type { AssetMapView } from "@/lib/assets/view";
import { describePosition, directionsUrl, formatCoordinates } from "@/lib/geo/position";
import { cn } from "@/lib/utils";
import { pinIcon, useLeafletMap } from "./use-leaflet-map";

type Props = {
  map: AssetMapView;
  /** Name of the current location, for the fallback line when only the site is pinned. */
  locationName: string;
  className?: string;
};

/**
 * Where the asset is, on a map, with a "Get directions" link for the phone's
 * maps app. Only rendered for viewers toAssetView gave a map to (technician
 * and up), so public scans never load it.
 */
export function AssetMap({ map: view, locationName, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const loaded = useLeafletMap(ref, view.point, view.kind === "asset" ? 17 : 15);

  useEffect(() => {
    if (!loaded) return;
    const { L, map } = loaded;
    const layers: Leaflet.Layer[] = [];
    const at: Leaflet.LatLngTuple = [view.point.lat, view.point.lng];
    if (view.kind === "asset" && view.accuracyM) {
      layers.push(L.circle(at, { radius: view.accuracyM, className: "ptl-map-accuracy", interactive: false }));
    }
    if (view.home) {
      layers.push(L.marker([view.home.lat, view.home.lng], { icon: pinIcon(L, "home"), title: "Home location", keyboard: false }));
    }
    layers.push(L.marker(at, { icon: pinIcon(L, view.kind), title: view.kind === "asset" ? "This asset" : locationName, keyboard: false }));
    for (const layer of layers) layer.addTo(map);
    map.setView(at, map.getZoom());
    return () => {
      for (const layer of layers) layer.remove();
    };
  }, [loaded, view, locationName]);

  const coordinates = formatCoordinates(view.point);

  return (
    <div className={cn("space-y-3", className)}>
      <div
        ref={ref}
        role="img"
        aria-label={`Map showing ${view.kind === "asset" ? "where this asset was pinned" : locationName}`}
        className="isolate h-56 w-full overflow-hidden rounded-lg border border-border bg-muted sm:h-64"
      />
      <div className="space-y-1 text-sm">
        {view.kind === "asset" ? (
          <p>
            <span className="font-medium">Pinned on the asset.</span>{" "}
            <span className="text-muted-foreground">
              {describePosition({ source: view.source ?? "map", accuracyM: view.accuracyM })}
              {view.recordedAt ? (
                <>
                  , <LocalTime value={view.recordedAt.toISOString()} format="date" />
                </>
              ) : null}
              .
            </span>
          </p>
        ) : (
          <p className="text-muted-foreground">
            Showing the pin for <span className="font-medium text-foreground">{locationName}</span>. Nobody has pinned this asset
            itself since it got there; verify it to pin its exact spot.
          </p>
        )}
        {view.home ? <p className="text-xs text-muted-foreground">The grey pin is its home location.</p> : null}
        <p className="flex items-center gap-1 font-mono text-xs text-muted-foreground">
          {coordinates}
          <CopyButton value={coordinates} label="Copy coordinates" />
        </p>
      </div>
      <Button asChild variant="outline" size="lg" className="h-11 w-full sm:w-auto">
        <a href={directionsUrl(view.point)} target="_blank" rel="noopener noreferrer">
          <Navigation /> Get directions
        </a>
      </Button>
    </div>
  );
}
