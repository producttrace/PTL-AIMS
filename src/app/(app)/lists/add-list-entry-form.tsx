"use client";

import { useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Crosshair, Loader2, MapPinPlus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { Position } from "@/lib/geo/position";
import { LIST_LABELS, type ListKind } from "@/lib/lists/kinds";
import { addListEntryAction } from "./actions";

// Leaflet needs the browser; the map loads only when someone pins a new location.
const LocationPicker = dynamic(() => import("@/components/map/location-picker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-lg" />,
});

export function AddListEntryForm({ kind }: { kind: ListKind }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { singular, max } = LIST_LABELS[kind];
  const id = `add-${kind}`;
  // Locations only: the map opens on "Use my location" or "Pin on map".
  const [map, setMap] = useState<"closed" | "locate" | "open">("closed");
  const [pin, setPin] = useState<Position | null>(null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const coordinates = kind === "location" && pin ? { lat: pin.lat, lng: pin.lng } : undefined;
      const result = await addListEntryAction({ kind, name, coordinates });
      if (!result.ok) {
        setError(result.error);
        inputRef.current?.focus();
        return;
      }
      toast.success(coordinates ? `Added “${result.entry.name}” with its map pin` : `Added “${result.entry.name}”`);
      setName("");
      setPin(null);
      setMap("closed");
      router.refresh();
      inputRef.current?.focus();
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-1.5">
      <Label htmlFor={id}>Add a {singular.toLowerCase()}</Label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={id}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={max}
          autoComplete="off"
          placeholder={kind === "department" ? "e.g. Finance" : "e.g. Head Office, Room 210"}
          className="h-11"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <Button type="submit" size="lg" className="h-11" disabled={pending || !name.trim()}>
          {pending ? <Loader2 className="animate-spin" /> : <Plus />} Add
        </Button>
      </div>
      {kind === "location" && map === "closed" ? (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="secondary" size="lg" className="h-11 flex-1 sm:flex-none" onClick={() => setMap("locate")}>
            <Crosshair /> Use my location
          </Button>
          <Button type="button" variant="ghost" size="lg" className="h-11" onClick={() => setMap("open")}>
            <MapPinPlus /> Pin on map
          </Button>
        </div>
      ) : null}
      {kind === "location" && map !== "closed" ? (
        <div className="space-y-2 pt-2">
          <LocationPicker id={`${id}-pin`} value={pin} onChange={setPin} mode="site" autoLocate={map === "locate"} />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setPin(null);
              setMap("closed");
            }}
          >
            Add without a pin
          </Button>
        </div>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
