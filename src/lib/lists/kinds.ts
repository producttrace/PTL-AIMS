import { z } from "zod";

/* Client-safe definitions for the managed lists (no server imports). */

export const LIST_KINDS = ["department", "location"] as const;
export type ListKind = (typeof LIST_KINDS)[number];

export const LIST_LABELS: Record<ListKind, { singular: string; plural: string; max: number }> = {
  department: { singular: "Department", plural: "Departments", max: 120 },
  location: { singular: "Location", plural: "Locations", max: 160 },
};

export const addListEntrySchema = z
  .object({
    kind: z.enum(LIST_KINDS),
    name: z.string().trim().min(1, "Enter a name"),
  })
  .superRefine((v, ctx) => {
    const max = LIST_LABELS[v.kind].max;
    if (v.name.length > max) ctx.addIssue({ code: "custom", path: ["name"], message: `Keep it to ${max} characters or fewer` });
  });

