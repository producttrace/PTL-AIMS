import { z } from "zod";

/*
 * Core fields every asset has, whatever its template (CLAUDE.md, Asset
 * templates). They are real columns because the scan view, events and privacy
 * rules depend on them. Client-safe: no server imports.
 */

export const ASSET_CONDITIONS = ["new", "good", "fair", "poor", "damaged"] as const;
export type AssetCondition = (typeof ASSET_CONDITIONS)[number];

/*
 * "missing" and disposal states are deliberately absent: verification and
 * disposal are later steps, and public scans must never reveal a missing asset.
 */
export const ASSET_STATUSES = ["active", "in_storage", "in_maintenance", "retired"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  damaged: "Damaged",
};

export const STATUS_LABELS: Record<AssetStatus, string> = {
  active: "In use",
  in_storage: "In storage",
  in_maintenance: "In maintenance",
  retired: "Retired",
};

/** Category suggestions for the register form; any short text is accepted. */
export const SUGGESTED_CATEGORIES = [
  "IT equipment",
  "Phones and tablets",
  "Vehicles",
  "Furniture",
  "General equipment",
] as const;

const requiredText = (label: string, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Core fields as entered on the register form. Used on the client and the server. */
export const coreFieldsSchema = z.object({
  name: requiredText("Asset name", 120),
  category: requiredText("Category", 60),
  condition: z.enum(ASSET_CONDITIONS, { error: "Choose a condition" }),
  status: z.enum(ASSET_STATUSES, { error: "Choose a status" }),
  departmentId: z.uuid({ error: "Choose the owning department" }),
  homeLocationId: z.uuid({ error: "Choose the home location" }),
  custodianName: optionalText("Custodian name", 120),
  custodianContact: optionalText("Custodian contact", 160),
  acquisitionDate: z
    .union([z.literal(""), z.iso.date({ error: "Enter a valid date" })])
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || v <= todayIso(), "Acquisition date cannot be in the future"),
});

export type CoreFieldsInput = z.input<typeof coreFieldsSchema>;
export type CoreFields = z.output<typeof coreFieldsSchema>;

function todayIso(): string {
  // Allow "today" in any timezone the browser might be in.
  return new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
