"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type FieldPath, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Fingerprint, Loader2, PlusCircle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { describedBy, FormField } from "@/components/form-field";
import { TemplateIcon } from "@/components/template-icon";
import { VisibilityBadge } from "@/components/visibility-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  CONDITION_LABELS,
  coreFieldsSchema,
  STATUS_LABELS,
  SUGGESTED_CATEGORIES,
  type CoreFieldsInput,
} from "@/lib/assets/core";
import { buildValuesSchema, type FieldDefinition } from "@/lib/templates/fields";
import type { Position } from "@/lib/geo/position";
import type { ListEntry } from "@/lib/lists/store";
import { registerAssetAction } from "../../actions";

// Leaflet needs the browser.
const LocationPicker = dynamic(() => import("@/components/map/location-picker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-lg" />,
});

type Props = {
  templateId: string;
  templateVersion: number;
  templateName: string;
  templateSlug: string | null;
  defaultCategory: string;
  fields: FieldDefinition[];
  departments: ListEntry[];
  locations: ListEntry[];
};

type FormValues = {
  core: Required<{ [K in keyof CoreFieldsInput]: string }>;
  values: Record<string, string | boolean>;
};

export function RegisterAssetForm({ templateId, templateVersion, templateName, templateSlug, defaultCategory, fields, departments, locations }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  // The same schemas the server uses: core fields plus this template version's fields.
  const resolver = useMemo(
    () =>
      zodResolver(z.object({ core: coreFieldsSchema, values: buildValuesSchema(fields) })) as unknown as Resolver<FormValues>,
    [fields],
  );

  const form = useForm<FormValues>({
    resolver,
    mode: "onTouched",
    defaultValues: {
      core: {
        name: "",
        category: defaultCategory,
        condition: "good",
        status: "active",
        departmentId: "",
        homeLocationId: "",
        custodianName: "",
        custodianContact: "",
        acquisitionDate: "",
      },
      values: Object.fromEntries(fields.map((f) => [f.key, f.type === "boolean" ? false : ""])),
    },
  });
  const { register, control, handleSubmit, formState, setError } = form;
  const [position, setPosition] = useState<Position | null>(null);
  const homeLocationId = useWatch({ control, name: "core.homeLocationId" });
  const home = locations.find((l) => l.id === homeLocationId);
  const homeSite = home?.coordinates ? { name: home.name, coordinates: home.coordinates } : null;
  // The template's own category first, then the standard ones.
  const categoryOptions = useMemo(
    () => [...new Set([defaultCategory, ...SUGGESTED_CATEGORIES])].map((c): [string, string] => [c, c]),
    [defaultCategory],
  );
  const err = (path: string) => {
    const [group, key] = path.split(".") as ["core" | "values", string];
    return (formState.errors[group] as Record<string, { message?: string }> | undefined)?.[key]?.message;
  };

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      try {
        const result = await registerAssetAction({
          templateId,
          templateVersion,
          core: values.core,
          values: values.values,
          ...(position ? { position } : {}),
        });
        if (result.ok) {
          toast.success(`Registered ${result.assetId}`);
          router.push(`/assets/${result.assetId}?registered=1`);
          return;
        }
        setFormError(result.error);
        for (const [path, message] of Object.entries(result.fieldErrors ?? {})) {
          setError(path as FieldPath<FormValues>, { message });
        }
      } catch {
        setFormError("Something went wrong while registering. Nothing was saved; please try again.");
      }
    });
  });

  const text = (path: `core.${keyof FormValues["core"]}`, label: string, opts: { required?: boolean; help?: string; placeholder?: string; type?: string; list?: string; aside?: React.ReactNode; autoComplete?: string } = {}) => {
    const id = path.replace(".", "-");
    const error = err(path);
    return (
      <FormField id={id} label={label} required={opts.required} help={opts.help} error={error} aside={opts.aside}>
        <Input
          id={id}
          type={opts.type ?? "text"}
          list={opts.list}
          placeholder={opts.placeholder}
          autoComplete={opts.autoComplete ?? "off"}
          className="h-11"
          {...describedBy(id, error, opts.help)}
          {...register(path)}
        />
      </FormField>
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {formError ? (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{formError}</p>
          </div>
        ) : null}

        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">About the asset</CardTitle>
            <CardDescription>Core details every asset has, whatever its template.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-3">
            <div className="sm:col-span-3">
              {text("core.name", "Asset name", { required: true, placeholder: "e.g. HP EliteBook 840 G10", help: "What people call it. Shown on the label." })}
            </div>
            <ChoiceField control={control} name="core.category" label="Category" error={err("core.category")} options={categoryOptions} required />
            <ChoiceField control={control} name="core.condition" label="Condition" error={err("core.condition")} options={ASSET_CONDITIONS.map((v) => [v, CONDITION_LABELS[v]])} required />
            <ChoiceField control={control} name="core.status" label="Status" error={err("core.status")} options={ASSET_STATUSES.map((v) => [v, STATUS_LABELS[v]])} required />
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">{templateName} details</CardTitle>
            <CardDescription>From the template. The tag on each field shows who can see it when the label is scanned.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            {fields.map((field) => (
              <TemplateFieldInput key={field.key} field={field} control={control} register={register} error={err(`values.${field.key}`)} />
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">Ownership and location</CardTitle>
            <CardDescription>Location and custodian are never shown to the public.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <ChoiceField
              control={control}
              name="core.departmentId"
              label="Owning department"
              error={err("core.departmentId")}
              options={departments.map((d) => [d.id, d.name])}
              help={departments.length ? undefined : "No departments yet."}
              aside={<ManageListLink />}
              required
            />
            <ChoiceField
              control={control}
              name="core.homeLocationId"
              label="Home location"
              error={err("core.homeLocationId")}
              options={locations.map((l) => [l.id, l.name])}
              help={locations.length ? "Where it normally lives." : "No locations yet."}
              aside={<ManageListLink />}
              required
            />
            {text("core.custodianName", "Custodian", { placeholder: "Person responsible", help: "Leave blank if it's not assigned to anyone yet.", autoComplete: "off" })}
            {text("core.custodianContact", "Custodian contact", {
              placeholder: "Phone or email",
              aside: <VisibilityBadge visibility="technician" short />,
            })}
            {text("core.acquisitionDate", "Acquisition date", { type: "date", help: "When the organisation got it." })}
            <FormField
              id="asset-position"
              label="Exact spot on the map"
              className="sm:col-span-2"
              aside={<VisibilityBadge visibility="technician" short />}
            >
              <LocationPicker id="asset-position" value={position} onChange={setPosition} site={homeSite} />
            </FormField>
          </CardContent>
        </Card>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <Card className="rounded-xl shadow-sm">
          <CardHeader className="flex flex-row items-center gap-3">
            <TemplateIcon slug={templateSlug} />
            <div className="min-w-0">
              <CardTitle className="truncate text-base font-medium">{templateName}</CardTitle>
              <CardDescription>
                Template version {templateVersion} · {fields.length} fields
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-dashed border-border p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Fingerprint className="size-3.5" aria-hidden /> Asset ID
              </p>
              <p className="mt-1 font-mono text-sm text-muted-foreground">AST-······</p>
              <p className="mt-2 text-xs text-muted-foreground">Issued when you register. Permanent, never reused.</p>
            </div>
            <Button type="submit" variant="brand" size="lg" className="h-11 w-full" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <PlusCircle />}
              {pending ? "Registering…" : "Register asset"}
            </Button>
          </CardContent>
        </Card>
      </aside>
    </form>
  );
}

function ManageListLink() {
  return (
    <Link href="/lists" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
      Not listed? Add it
    </Link>
  );
}

type ControlType = ReturnType<typeof useForm<FormValues>>["control"];
type RegisterType = ReturnType<typeof useForm<FormValues>>["register"];

function ChoiceField({
  control,
  name,
  label,
  options,
  error,
  required,
  help,
  aside,
}: {
  control: ControlType;
  name: FieldPath<FormValues>;
  label: string;
  options: Array<[string, string]>;
  error?: string;
  required?: boolean;
  help?: string;
  aside?: React.ReactNode;
}) {
  const id = name.replace(".", "-");
  return (
    <FormField id={id} label={label} required={required} help={help} error={error} aside={aside}>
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

function TemplateFieldInput({
  field,
  control,
  register,
  error,
}: {
  field: FieldDefinition;
  control: ControlType;
  register: RegisterType;
  error?: string;
}) {
  const name = `values.${field.key}` as const;
  const id = `values-${field.key}`;
  const help = field.helpText || undefined;
  const aside = <VisibilityBadge visibility={field.visibility} short />;

  if (field.type === "select") {
    return (
      <ChoiceField
        control={control}
        name={name}
        label={field.label}
        options={field.options.map((o) => [o, o])}
        error={error}
        required={field.required}
        help={help}
        aside={aside}
      />
    );
  }

  if (field.type === "boolean") {
    return (
      <FormField id={id} label={field.label} help={help} error={error} aside={aside}>
        <Controller
          control={control}
          name={name}
          render={({ field: f }) => (
            <label className="flex h-11 cursor-pointer items-center gap-3 rounded-lg border border-input px-3 text-sm">
              <Checkbox id={id} checked={f.value === true} onCheckedChange={(v) => f.onChange(v === true)} onBlur={f.onBlur} />
              Yes
            </label>
          )}
        />
      </FormField>
    );
  }

  const inputType = field.type === "number" ? "number" : field.type === "date" ? "date" : "text";
  return (
    <FormField id={id} label={field.label} required={field.required} help={help} error={error} aside={aside}>
      <Input
        id={id}
        type={inputType}
        inputMode={field.type === "number" ? "decimal" : undefined}
        step={field.type === "number" ? "any" : undefined}
        autoComplete="off"
        className="h-11"
        {...describedBy(id, error, help)}
        {...register(name)}
      />
    </FormField>
  );
}
