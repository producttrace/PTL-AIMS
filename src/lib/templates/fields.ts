import { z } from "zod";

/*
 * Asset template definitions (CLAUDE.md, Asset templates). A template is a
 * named list of field definitions; the register form and the server-side
 * validation are both generated from it. Client-safe: no server imports.
 */

export const FIELD_TYPES = ["text", "number", "date", "select", "boolean"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_VISIBILITIES = ["public", "technician", "staff"] as const;
export type FieldVisibility = (typeof FIELD_VISIBILITIES)[number];

/** New custom fields are staff-only until someone deliberately widens them. */
export const DEFAULT_FIELD_VISIBILITY: FieldVisibility = "staff";

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
  select: "Choice list",
  boolean: "Yes / no",
};

export const VISIBILITY_LABELS: Record<FieldVisibility, string> = {
  public: "Anyone who scans",
  technician: "Technicians and staff",
  staff: "Staff only",
};

export const MAX_FIELDS = 40;
export const MAX_OPTIONS = 50;

/** Core asset columns. Template fields may not shadow them. */
export const RESERVED_FIELD_KEYS = new Set([
  "name",
  "category",
  "condition",
  "status",
  "department",
  "home_location",
  "current_location",
  "custodian",
  "custodian_name",
  "custodian_contact",
  "acquisition_date",
  "asset_id",
  "template_id",
  "template_version",
]);

const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

export const fieldKeySchema = z
  .string()
  .min(1, "Key is required")
  .max(40, "Key must be 40 characters or fewer")
  .regex(FIELD_KEY_PATTERN, "Use lower-case letters, digits and underscores, starting with a letter")
  .refine((key) => !RESERVED_FIELD_KEYS.has(key), "This key is used by a core asset field");

export const fieldDefinitionSchema = z
  .object({
    key: fieldKeySchema,
    label: z.string().trim().min(1, "Label is required").max(60, "Label must be 60 characters or fewer"),
    type: z.enum(FIELD_TYPES),
    required: z.boolean(),
    options: z
      .array(z.string().trim().min(1, "Options cannot be blank").max(60, "Options must be 60 characters or fewer"))
      .max(MAX_OPTIONS, `At most ${MAX_OPTIONS} options`),
    helpText: z.string().trim().max(200, "Help text must be 200 characters or fewer"),
    visibility: z.enum(FIELD_VISIBILITIES),
  })
  .superRefine((field, ctx) => {
    if (field.type !== "select") return;
    if (field.options.length === 0) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Add at least one option" });
    }
    const seen = new Set<string>();
    for (const option of field.options) {
      const normal = option.toLowerCase();
      if (seen.has(normal)) {
        ctx.addIssue({ code: "custom", path: ["options"], message: `"${option}" is listed twice` });
      }
      seen.add(normal);
    }
  });

export type FieldDefinition = z.output<typeof fieldDefinitionSchema>;

/** The editable content of a template. Every save of changed content is a new version. */
export const templateContentSchema = z
  .object({
    name: z.string().trim().min(1, "Template name is required").max(80, "Name must be 80 characters or fewer"),
    description: z.string().trim().max(300, "Description must be 300 characters or fewer"),
    category: z.string().trim().min(1, "Default category is required").max(60, "Category must be 60 characters or fewer"),
    fields: z
      .array(fieldDefinitionSchema)
      .min(1, "Add at least one field")
      .max(MAX_FIELDS, `A template can have at most ${MAX_FIELDS} fields`),
  })
  .superRefine((template, ctx) => {
    const seen = new Map<string, number>();
    template.fields.forEach((field, index) => {
      const first = seen.get(field.key);
      if (first !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["fields", index, "key"],
          message: `Key "${field.key}" is already used by field ${first + 1}`,
        });
      } else {
        seen.set(field.key, index);
      }
    });
  });

export type TemplateContentInput = z.input<typeof templateContentSchema>;
export type TemplateContent = z.output<typeof templateContentSchema>;

/** Drops options from non-choice fields so stored definitions stay tidy. */
export function normalizeTemplateContent(content: TemplateContent): TemplateContent {
  return {
    ...content,
    fields: content.fields.map((field) => ({
      ...field,
      options: field.type === "select" ? field.options : [],
      required: field.type === "boolean" ? false : field.required,
    })),
  };
}

/** Suggests a field key from its label: "Warranty end" → "warranty_end". */
export function keyFromLabel(label: string): string {
  const key = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40)
    .replace(/_+$/, "");
  if (!key) return "";
  const safe = /^[a-z]/.test(key) ? key : `field_${key}`.slice(0, 40);
  return RESERVED_FIELD_KEYS.has(safe) ? `${safe}_detail` : safe;
}

/** A value stored for a template field, keyed by the field's `key`. */
export type TemplateValue = string | number | boolean;
export type TemplateValues = Record<string, TemplateValue>;

const isBlank = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "") ||
  (typeof value === "number" && Number.isNaN(value));

function fieldValueSchema(field: FieldDefinition): z.ZodType<TemplateValue | undefined> {
  const required = `${field.label} is required`;

  if (field.type === "boolean") {
    // A checkbox always has an answer; an unticked box is "no".
    return z.preprocess((v) => (isBlank(v) ? false : v), z.boolean({ error: `${field.label} must be yes or no` }));
  }

  let schema: z.ZodType<TemplateValue>;
  switch (field.type) {
    case "text":
      schema = z.string({ error: required }).trim().max(500, `${field.label} must be 500 characters or fewer`);
      break;
    case "number":
      schema = z.preprocess(
        (v) => (typeof v === "string" ? Number(v.trim()) : v),
        z
          .number({ error: (issue) => (issue.input === undefined ? required : `${field.label} must be a number`) })
          .finite(`${field.label} must be a number`),
      );
      break;
    case "date":
      schema = z.iso.date({ error: (issue) => (issue.input === undefined ? required : `${field.label} must be a valid date`) });
      break;
    case "select":
      schema = z.enum(field.options as [string, ...string[]], {
        error: (issue) => (issue.input === undefined ? required : `Choose one of the listed options for ${field.label}`),
      });
      break;
  }

  return z.preprocess(
    (v) => (isBlank(v) ? undefined : v),
    field.required ? schema : schema.optional(),
  );
}

/**
 * Builds the Zod schema for a template's values. Unknown keys are rejected:
 * the server decides which fields exist, never the client. Blank optional
 * values come out as undefined; use `compactValues` before storing.
 */
export function buildValuesSchema(fields: readonly FieldDefinition[]) {
  const shape: Record<string, z.ZodType<TemplateValue | undefined>> = {};
  for (const field of fields) shape[field.key] = fieldValueSchema(field);
  return z.strictObject(shape);
}

/** Removes unanswered optional fields so stored JSON only holds real values. */
export function compactValues(values: Record<string, TemplateValue | undefined>): TemplateValues {
  const out: TemplateValues = {};
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** A blank field definition for the template builder. */
export function blankField(): FieldDefinition {
  return {
    key: "",
    label: "",
    type: "text",
    required: false,
    options: [],
    helpText: "",
    visibility: DEFAULT_FIELD_VISIBILITY,
  };
}
