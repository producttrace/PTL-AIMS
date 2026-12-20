"use server";

import { z } from "zod";
import { db } from "@/db";
import { requireRole } from "@/lib/session";
import { templateContentSchema } from "@/lib/templates/fields";
import { createTemplate, getTemplate, saveTemplateVersion } from "@/lib/templates/store";
import { canEditTemplate, TEMPLATE_MANAGER_ROLES } from "@/lib/templates/versioning";

export type TemplateActionResult =
  | { ok: true; templateId: string; version: number; changed: boolean }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const idSchema = z.uuid();

function invalid(error: z.ZodError): TemplateActionResult {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
  return { ok: false, error: "Check the highlighted fields.", fieldErrors };
}

/** Creates a custom template, optionally as a duplicate of another (built-in or custom). */
export async function createTemplateAction(duplicatedFromId: string | null, input: unknown): Promise<TemplateActionResult> {
  const user = await requireRole(TEMPLATE_MANAGER_ROLES);
  const parsed = templateContentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  let sourceId: string | null = null;
  if (duplicatedFromId !== null) {
    const id = idSchema.safeParse(duplicatedFromId);
    if (!id.success || !(await getTemplate(db(), id.data))) return { ok: false, error: "The template you duplicated no longer exists." };
    sourceId = id.data;
  }

  const template = await createTemplate(db(), parsed.data, { actorId: user.id, duplicatedFromId: sourceId });
  return { ok: true, templateId: template.id, version: 1, changed: true };
}

/** Saves changes to a custom template as a new version. Built-in templates are refused. */
export async function saveTemplateAction(templateId: string, input: unknown): Promise<TemplateActionResult> {
  const user = await requireRole(TEMPLATE_MANAGER_ROLES);
  const id = idSchema.safeParse(templateId);
  if (!id.success) return { ok: false, error: "That template does not exist." };
  const found = await getTemplate(db(), id.data);
  if (!found) return { ok: false, error: "That template does not exist." };
  if (!canEditTemplate(found.template, user.role)) {
    return { ok: false, error: "Built-in templates can't be edited. Duplicate it to make your own version." };
  }

  const parsed = templateContentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const saved = await saveTemplateVersion(db(), id.data, parsed.data, { actorId: user.id });
  return { ok: true, templateId: saved.template.id, version: saved.version, changed: saved.changed };
}
