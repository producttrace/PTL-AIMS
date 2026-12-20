"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch, type Control, type FieldPath, type UseFormReturn } from "react-hook-form";
import { ArrowDown, ArrowUp, CircleAlert, Eye, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { describedBy, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SUGGESTED_CATEGORIES } from "@/lib/assets/core";
import {
  blankField,
  FIELD_TYPE_LABELS,
  FIELD_TYPES,
  FIELD_VISIBILITIES,
  keyFromLabel,
  MAX_FIELDS,
  templateContentSchema,
  VISIBILITY_LABELS,
  type FieldDefinition,
  type TemplateContent,
} from "@/lib/templates/fields";
import type { TemplateActionResult } from "@/app/(app)/templates/actions";
import { TemplatePreview } from "./template-preview";

export type BuilderField = Omit<FieldDefinition, "options"> & { optionsText: string; keyEdited: boolean };
export type BuilderValues = { name: string; description: string; category: string; fields: BuilderField[] };

type Props = {
  mode: "create" | "edit";
  initial: TemplateContent;
  /** Shown above the form, e.g. "Duplicating IT equipment". */
  note?: React.ReactNode;
  /** A server action, already bound to the template or duplicate source. */
  action: (content: TemplateContent) => Promise<TemplateActionResult>;
};

const toBuilderField = (field: FieldDefinition, keyEdited: boolean): BuilderField => {
  const { options, ...rest } = field;
  return { ...rest, optionsText: options.join("\n"), keyEdited };
};

export function toContent(values: BuilderValues): TemplateContent {
  return {
    name: values.name,
    description: values.description,
    category: values.category,
    fields: values.fields.map(({ optionsText, keyEdited, ...field }) => {
      void keyEdited; // builder-only state, not part of the template
      const options = optionsText
        .split("\n")
        .map((o) => o.trim())
        .filter(Boolean);
      return { ...field, options: field.type === "select" ? options : [] };
    }),
  };
}

export function TemplateBuilder({ mode, initial, note, action }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<BuilderValues>({
    defaultValues: {
      name: initial.name,
      description: initial.description,
      category: initial.category,
      // Existing keys stay put when a label is reworded; only new fields follow their label.
      fields: initial.fields.length ? initial.fields.map((f) => toBuilderField(f, true)) : [toBuilderField(blankField(), false)],
    },
  });
  const { control, register, handleSubmit, setError, clearErrors, formState } = form;
  const fieldArray = useFieldArray({ control, name: "fields", keyName: "rhfKey" });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    clearErrors();
    const parsed = templateContentSchema.safeParse(toContent(values));
    if (!parsed.success) {
      parsed.error.issues.forEach((issue, i) => {
        const path = issue.path.join(".").replace(/\.options(\.\d+)?$/, ".optionsText");
        setError((path || "root") as FieldPath<BuilderValues>, { message: issue.message }, { shouldFocus: i === 0 });
      });
      setFormError("Some fields need attention before this template can be saved.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await action(parsed.data);
        if (!result.ok) {
          setFormError(result.error);
          for (const [path, message] of Object.entries(result.fieldErrors ?? {})) {
            setError(path.replace(/\.options(\.\d+)?$/, ".optionsText") as FieldPath<BuilderValues>, { message });
          }
          return;
        }
        toast.success(
          mode === "create" ? "Template created" : result.changed ? `Saved as version ${result.version}` : "No changes to save",
        );
        router.push(`/templates/${result.templateId}`);
      } catch {
        setFormError("Something went wrong while saving. Nothing was saved; please try again.");
      }
    });
  });

  const fieldsError = formState.errors.fields?.root?.message ?? formState.errors.fields?.message;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        {note}
        {formError ? (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{formError}</p>
          </div>
        ) : null}

        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">Template</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <FormField id="name" label="Name" required error={formState.errors.name?.message} className="sm:col-span-2">
              <Input id="name" className="h-11" placeholder="e.g. Two-way radio" {...describedBy("name", formState.errors.name?.message)} {...register("name")} />
            </FormField>
            <FormField
              id="category"
              label="Default category"
              required
              help="Pre-filled on the register form."
              error={formState.errors.category?.message}
            >
              <Input id="category" list="builder-categories" className="h-11" {...describedBy("category", formState.errors.category?.message, true)} {...register("category")} />
            </FormField>
            <datalist id="builder-categories">
              {SUGGESTED_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <FormField id="description" label="Description" error={formState.errors.description?.message}>
              <Input id="description" className="h-11" placeholder="What kind of assets is it for?" {...register("description")} />
            </FormField>
          </CardContent>
        </Card>

        <section className="space-y-3" aria-labelledby="fields-heading">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="fields-heading" className="text-base font-medium">
                Fields
              </h2>
              <p className="text-sm text-muted-foreground">
                Core details (name, category, condition, status, department, location, custodian, acquisition date) are always included.
              </p>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">
              {fieldArray.fields.length} / {MAX_FIELDS}
            </span>
          </div>
          {fieldsError ? (
            <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
              <CircleAlert className="size-4" aria-hidden /> {fieldsError}
            </p>
          ) : null}

          <ol className="space-y-3">
            {fieldArray.fields.map((row, index) => (
              <FieldRow
                key={row.rhfKey}
                form={form}
                index={index}
                count={fieldArray.fields.length}
                onMove={(to) => fieldArray.move(index, to)}
                onRemove={() => fieldArray.remove(index)}
              />
            ))}
          </ol>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11 w-full border-dashed"
            disabled={fieldArray.fields.length >= MAX_FIELDS}
            onClick={() => fieldArray.append(toBuilderField(blankField(), false), { shouldFocus: true, focusName: `fields.${fieldArray.fields.length}.label` })}
          >
            <Plus /> Add field
          </Button>
        </section>

        <div className="flex flex-col-reverse gap-2 border-t border-border pt-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" size="lg" className="h-11" onClick={() => router.back()} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" size="lg" className="h-11" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />}
            {pending ? "Saving…" : mode === "create" ? "Create template" : "Save as new version"}
          </Button>
        </div>
      </div>

      <aside className="xl:col-span-2" aria-labelledby="preview-heading">
        <div className="space-y-3 xl:sticky xl:top-20">
          <h2 id="preview-heading" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Eye className="size-4" aria-hidden /> Live preview of the register form
          </h2>
          <PreviewPane control={control} />
        </div>
      </aside>
    </form>
  );
}

function PreviewPane({ control }: { control: Control<BuilderValues> }) {
  // Watched values can be momentarily partial while rows are added or moved.
  const values = useWatch({ control });
  const fields = (values.fields ?? []).map((f) => ({ ...toBuilderField(blankField(), false), ...f }) as BuilderField);
  return (
    <TemplatePreview
      content={toContent({ name: values.name ?? "", description: values.description ?? "", category: values.category ?? "", fields })}
    />
  );
}

function FieldRow({
  form,
  index,
  count,
  onMove,
  onRemove,
}: {
  form: UseFormReturn<BuilderValues>;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { control, register, setValue, getValues, formState } = form;
  const type = useWatch({ control, name: `fields.${index}.type` });
  const visibility = useWatch({ control, name: `fields.${index}.visibility` });
  const label = useWatch({ control, name: `fields.${index}.label` });
  const errors = formState.errors.fields?.[index];
  const id = (name: string) => `field-${index}-${name}`;

  return (
    <li className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
        <p className="min-w-0 truncate text-sm font-medium">
          <span className="text-muted-foreground">{index + 1}.</span> {label || "New field"}
        </p>
        <div className="flex shrink-0 items-center">
          <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={`Move field ${index + 1} up`} disabled={index === 0} onClick={() => onMove(index - 1)}>
            <ArrowUp />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={`Move field ${index + 1} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
            <ArrowDown />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-9 text-destructive hover:text-destructive" aria-label={`Remove field ${index + 1}`} onClick={onRemove}>
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <FormField id={id("label")} label="Label" required error={errors?.label?.message}>
          <Input
            id={id("label")}
            className="h-11"
            placeholder="e.g. Serial number"
            {...describedBy(id("label"), errors?.label?.message)}
            {...register(`fields.${index}.label`, {
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                if (!getValues(`fields.${index}.keyEdited`)) {
                  setValue(`fields.${index}.key`, keyFromLabel(event.target.value), { shouldValidate: false });
                }
              },
            })}
          />
        </FormField>

        <FormField id={id("type")} label="Type" error={errors?.type?.message}>
          <Controller
            control={control}
            name={`fields.${index}.type`}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={id("type")} className="h-11! w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {FIELD_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>

        <FormField id={id("key")} label="Key" help="Stored with the asset. Lower-case letters, digits and _." error={errors?.key?.message}>
          <Input
            id={id("key")}
            className="h-11 font-mono"
            spellCheck={false}
            autoCapitalize="off"
            {...describedBy(id("key"), errors?.key?.message, true)}
            {...register(`fields.${index}.key`, {
              onChange: () => setValue(`fields.${index}.keyEdited`, true),
            })}
          />
        </FormField>

        <FormField
          id={id("visibility")}
          label="Visible to"
          help={visibility === "public" ? "Anyone who scans the label will see this. Never use it for personal or financial data." : undefined}
          error={errors?.visibility?.message}
        >
          <Controller
            control={control}
            name={`fields.${index}.visibility`}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={id("visibility")} className="h-11! w-full" {...describedBy(id("visibility"), undefined, visibility === "public")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_VISIBILITIES.map((v) => (
                    <SelectItem key={v} value={v}>
                      {VISIBILITY_LABELS[v]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>

        {type === "select" ? (
          <FormField
            id={id("options")}
            label="Options"
            required
            help="One per line."
            error={errors?.optionsText?.message}
            className="sm:col-span-2"
          >
            <Textarea
              id={id("options")}
              rows={4}
              placeholder={"Laptop\nDesktop\nMonitor"}
              {...describedBy(id("options"), errors?.optionsText?.message, true)}
              {...register(`fields.${index}.optionsText`)}
            />
          </FormField>
        ) : null}

        <FormField id={id("help")} label="Help text" error={errors?.helpText?.message} className={type === "boolean" ? "sm:col-span-2" : undefined}>
          <Input id={id("help")} className="h-11" placeholder="Optional hint shown under the field" {...register(`fields.${index}.helpText`)} />
        </FormField>

        {type !== "boolean" ? (
          <div className="flex items-end">
            <Controller
              control={control}
              name={`fields.${index}.required`}
              render={({ field }) => (
                <label htmlFor={id("required")} className="flex h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-input px-3 text-sm">
                  Required
                  <Switch id={id("required")} checked={field.value} onCheckedChange={field.onChange} />
                </label>
              )}
            />
          </div>
        ) : null}
      </div>
    </li>
  );
}
