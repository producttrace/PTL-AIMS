import { hasRole, type Viewer } from "@/lib/roles";
import { canonicalJson } from "@/lib/history/canonical-json";
import type { TemplateContent } from "./fields";

/*
 * Template versioning rules (CLAUDE.md, Asset templates). Editing a template
 * never changes an existing version: changed content becomes a new version,
 * and assets keep the version they were registered with. Pure functions, so
 * the rules are tested without a database.
 */

export const TEMPLATE_MANAGER_ROLES = ["admin", "staff"] as const;

/** Only admin and staff create, duplicate or edit templates. */
export function canManageTemplates(viewer: Viewer): boolean {
  return hasRole(viewer, TEMPLATE_MANAGER_ROLES);
}

/** Built-in templates are never edited in place, only duplicated. */
export function canEditTemplate(template: { isBuiltIn: boolean }, viewer: Viewer): boolean {
  return !template.isBuiltIn && canManageTemplates(viewer);
}

/** True when two versions have the same content (order of fields matters). */
export function sameTemplateContent(a: TemplateContent, b: TemplateContent): boolean {
  return canonicalJson(a) === canonicalJson(b);
}

export type TemplateSavePlan =
  | { kind: "unchanged"; version: number }
  | { kind: "new-version"; version: number };

/**
 * Decides what saving `next` over a template's latest version does. Throws for
 * built-in templates: callers must duplicate those instead.
 */
export function planTemplateSave(
  current: { isBuiltIn: boolean; currentVersion: number; content: TemplateContent },
  next: TemplateContent,
): TemplateSavePlan {
  if (current.isBuiltIn) {
    throw new Error("Built-in templates cannot be edited. Duplicate it to make your own version.");
  }
  if (sameTemplateContent(current.content, next)) {
    return { kind: "unchanged", version: current.currentVersion };
  }
  return { kind: "new-version", version: current.currentVersion + 1 };
}

/** Name for a duplicate: "IT equipment" → "IT equipment (copy)". */
export function duplicateName(name: string): string {
  const base = name.replace(/\s+\(copy(?: \d+)?\)$/, "");
  return `${base} (copy)`.slice(0, 80);
}
