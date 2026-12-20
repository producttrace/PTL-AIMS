"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, MapPinPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { Coordinates, Position } from "@/lib/geo/position";
import { setLocationPinAction } from "./actions";

const LocationPicker = dynamic(() => import("@/components/map/location-picker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-lg" />,
});

/** Sets where a location on the list is, so maps can show it and assets there without their own pin. */
export function LocationPinDialog({ id, name, coordinates }: { id: string; name: string; coordinates: Coordinates | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<Position | null>(coordinates ? { ...coordinates, source: "map" } : null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await setLocationPinAction({ id, coordinates: value ? { lat: value.lat, lng: value.lng } : null });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(value ? `Pinned “${name}” on the map` : `Removed the pin for “${name}”`);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setValue(coordinates ? { ...coordinates, source: "map" } : null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-9 shrink-0 text-muted-foreground">
          {coordinates ? <MapPin /> : <MapPinPlus />}
          {coordinates ? "Edit pin" : "Pin on map"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pin “{name}”</DialogTitle>
          <DialogDescription>
            Assets at this location without a pin of their own are shown here on the map. Only technicians and the asset office see it.
          </DialogDescription>
        </DialogHeader>
        {open ? <LocationPicker id={`pin-${id}`} value={value} onChange={setValue} mode="site" /> : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" size="lg" className="h-11" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button size="lg" className="h-11" onClick={save} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : null} Save pin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
