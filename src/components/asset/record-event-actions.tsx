"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type Control, type FieldValues, type Path, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck, CircleAlert, Loader2, MapPin, UserRoundCheck, Wrench, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { recordEventAction } from "@/app/(app)/assets/actions";
import { describedBy, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ASSET_CONDITIONS, CONDITION_LABELS, STATUS_LABELS, type AssetCondition, type AssetStatus } from "@/lib/assets/core";
import {
  assignInputSchema,
  maintainInputSchema,
  MAINTENANCE_KIND_LABELS,
  MAINTENANCE_KINDS,
  MAINTENANCE_STATUSES,
  moveInputSchema,
  RECORD_ACTION_LABELS,
  verifyInputSchema,
  type RecordableEventType,
} from "@/lib/history/events";
import type { Coordinates, Position } from "@/lib/geo/position";
import type { ListEntry } from "@/lib/lists/store";
import { cn } from "@/lib/utils";

// Leaflet needs the browser; the map loads only when a verify or move form opens.
const LocationPicker = dynamic(() => import("@/components/map/location-picker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-lg" />,
});

type Defaults = {
  condition: AssetCondition;
  status: AssetStatus;
  currentLocationId: string;
  custodianName: string | null;
  custodianContact: string | null;
  /** Where the asset was last seen on the map, if this viewer may know: a starting point for the pin. */
  mapPoint?: Coordinates | null;
};

type Props = {
  assetId: string;
  /** The kinds this viewer may record, already checked on the server. */
  types: RecordableEventType[];
  locations: ListEntry[];
  defaults: Defaults;
  canEnterCost: boolean;
  /** "bottom" on the phone-first scan page, "right" in the asset register. */
  side?: "bottom" | "right";
  className?: string;
};

const ICONS: Record<RecordableEventType, LucideIcon> = {
  verify: BadgeCheck,
  maintain: Wrench,
  move: MapPin,
  assign: UserRoundCheck,
};

const DESCRIPTIONS: Record<RecordableEventType, string> = {
  verify: "Confirm you have seen this asset, where it is and what state it is in.",
  maintain: "Record service, repair or inspection work and the state it left the asset in.",
  move: "Record that the asset has moved to another location.",
  assign: "Hand the asset to a custodian, or return it to the asset office.",
};

/**
 * Buttons for recording events, each opening a short form in a sheet. Every
 * saved event is appended to the asset's hash chain on the server.
 */
export function RecordEventActions({ assetId, types, locations, defaults, canEnterCost, side = "right", className }: Props) {
  const [open, setOpen] = useState<RecordableEventType | null>(null);
  if (!types.length) return null;

  return (
    <>
      <div className={cn("grid grid-cols-2 gap-2 sm:flex sm:flex-wrap", className)}>
        {types.map((type) => {
          const Icon = ICONS[type];
          return (
            <Button
              key={type}
              variant={type === "verify" ? "default" : "outline"}
              size="lg"
              className="h-11 sm:flex-1"
              onClick={() => setOpen(type)}
            >
              <Icon /> {RECORD_ACTION_LABELS[type]}
            </Button>
          );
        })}
      </div>
      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetContent side={side} className={cn("overflow-y-auto", side === "bottom" ? "max-h-[90dvh] rounded-t-xl sm:mx-auto sm:max-w-xl" : "w-full sm:max-w-md")}>
          {open ? (
            <>
              <SheetHeader>
                <SheetTitle>
                  {RECORD_ACTION_LABELS[open]} <span className="font-mono text-sm text-muted-foreground">{assetId}</span>
                </SheetTitle>
                <SheetDescription>{DESCRIPTIONS[open]}</SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-6">
                <EventForm
                  key={open}
                  type={open}
                  assetId={assetId}
                  locations={locations}
                  defaults={defaults}
                  canEnterCost={canEnterCost}
                  onDone={() => setOpen(null)}
                />
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

const SCHEMAS = {
  verify: verifyInputSchema,
  maintain: maintainInputSchema,
  move: moveInputSchema,
  assign: assignInputSchema,
} satisfies Record<RecordableEventType, z.ZodType>;

type FormValues = Record<string, string>;

function EventForm({
  type,
  assetId,
  locations,
  defaults,
  canEnterCost,
  onDone,
}: {
  type: RecordableEventType;
  assetId: string;
  locations: ListEntry[];
  defaults: Defaults;
  canEnterCost: boolean;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(SCHEMAS[type]) as unknown as Resolver<FormValues>, [type]);

  const defaultValues: FormValues = {
    type,
    locationId: type === "verify" ? defaults.currentLocationId : "",
    condition: defaults.condition,
    note: "",
    custodianName: "",
    custodianContact: "",
    kind: "service",
    summary: "",
    performedBy: "",
    cost: "",
    statusAfter: (MAINTENANCE_STATUSES as readonly string[]).includes(defaults.status) ? defaults.status : "active",
    conditionAfter: defaults.condition,
  };
  const form = useForm<FormValues>({ resolver, mode: "onTouched", defaultValues });
  const { register, control, handleSubmit, formState, setError } = form;
  const err = (name: string) => formState.errors[name]?.message as string | undefined;
  const [position, setPosition] = useState<Position | null>(null);
  const canPin = type === "verify" || type === "move";
  const locationId = useWatch({ control, name: "locationId" });
  const chosen = canPin ? locations.find((l) => l.id === locationId) : undefined;
  const site = chosen?.coordinates ? { name: chosen.name, coordinates: chosen.coordinates } : null;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await recordEventAction(assetId, canPin && position ? { ...values, position } : values);
      if (!result.ok) {
        setFormError(result.error);
        for (const [name, message] of Object.entries(result.fieldErrors ?? {})) setError(name, { message });
        return;
      }
      toast.success(`${RECORD_ACTION_LABELS[type]} recorded`, {
        description: `Event #${result.sequence} added to ${assetId}'s history and sealed.`,
      });
      onDone();
      router.refresh();
    });
  });

  const locationOptions = locations.map((l) => [l.id, l.name] as const);
  const conditionOptions = ASSET_CONDITIONS.map((c) => [c, CONDITION_LABELS[c]] as const);

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {type === "verify" ? (
        <>
          <SelectField control={control} name="locationId" label="Where is it?" options={locationOptions} error={err("locationId")} required help="Change this if you found it somewhere other than its recorded location." />
          <SelectField control={control} name="condition" label="Condition you saw" options={conditionOptions} error={err("condition")} required />
        </>
      ) : null}

      {type === "move" ? (
        <SelectField
          control={control}
          name="locationId"
          label="Moving to"
          options={locationOptions.filter(([id]) => id !== defaults.currentLocationId)}
          error={err("locationId")}
          required
        />
      ) : null}

      {type === "assign" ? (
        <>
          {defaults.custodianName ? (
            <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">
              Currently held by <span className="font-medium">{defaults.custodianName}</span>. Leave the name empty to return it to
              the asset office.
            </p>
          ) : (
            <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">Nobody holds this asset at the moment.</p>
          )}
          <FormField id="custodianName" label="New custodian" error={err("custodianName")}>
            <Input id="custodianName" className="h-11" autoComplete="off" {...describedBy("custodianName", err("custodianName"))} {...register("custodianName")} />
          </FormField>
          <FormField id="custodianContact" label="Custodian contact" help="Phone or email. Visible to technicians and the asset office only." error={err("custodianContact")}>
            <Input id="custodianContact" className="h-11" autoComplete="off" {...describedBy("custodianContact", err("custodianContact"), true)} {...register("custodianContact")} />
          </FormField>
        </>
      ) : null}

      {type === "maintain" ? (
        <>
          <SelectField control={control} name="kind" label="Kind of work" options={MAINTENANCE_KINDS.map((k) => [k, MAINTENANCE_KIND_LABELS[k]] as const)} error={err("kind")} required />
          <FormField id="summary" label="What was done" required error={err("summary")}>
            <Textarea id="summary" rows={3} {...describedBy("summary", err("summary"))} {...register("summary")} />
          </FormField>
          <FormField id="performedBy" label="Performed by" help="Technician or supplier, if not you." error={err("performedBy")}>
            <Input id="performedBy" className="h-11" autoComplete="off" {...describedBy("performedBy", err("performedBy"), true)} {...register("performedBy")} />
          </FormField>
          {canEnterCost ? (
            <FormField id="cost" label="Cost (KES)" help="Visible to the asset office only." error={err("cost")}>
              <Input id="cost" type="number" inputMode="decimal" min={0} step="any" className="h-11" {...describedBy("cost", err("cost"), true)} {...register("cost")} />
            </FormField>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField control={control} name="statusAfter" label="Status after" options={MAINTENANCE_STATUSES.map((s) => [s, STATUS_LABELS[s]] as const)} error={err("statusAfter")} required />
            <SelectField control={control} name="conditionAfter" label="Condition after" options={conditionOptions} error={err("conditionAfter")} required />
          </div>
        </>
      ) : null}

      {canPin ? (
        <FormField
          id="event-position"
          label={type === "verify" ? "Exact spot" : "Exact spot at the new location"}
          help={null}
          aside={<span className="text-xs text-muted-foreground">Optional</span>}
        >
          <LocationPicker
            id="event-position"
            value={position}
            onChange={setPosition}
            site={site}
            fallbackCenter={type === "verify" ? defaults.mapPoint : null}
          />
        </FormField>
      ) : null}

      {type !== "maintain" ? (
        <FormField id="note" label="Note" help="Optional. Becomes part of the permanent record." error={err("note")}>
          <Textarea id="note" rows={2} {...describedBy("note", err("note"), true)} {...register("note")} />
        </FormField>
      ) : null}

      {formError ? (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
        </p>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Saved events cannot be edited or deleted. A mistake is fixed by recording a new event.
      </p>
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null} Save to history
      </Button>
    </form>
  );
}

function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  options,
  error,
  help,
  required,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: readonly (readonly [string, string])[];
  error?: string;
  help?: string;
  required?: boolean;
}) {
  const id = `event-${name}`;
  return (
    <FormField id={id} label={label} required={required} help={help} error={error}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={String(field.value ?? "")} onValueChange={field.onChange}>
            <SelectTrigger id={id} className="h-11! w-full" onBlur={field.onBlur} {...describedBy(id, error, help)}>
              <SelectValue placeholder="Choose…" />
            </SelectTrigger>
            <SelectContent>
              {options.map(([value, text]) => (
                <SelectItem key={value} value={value}>
                  {text}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </FormField>
  );
}
