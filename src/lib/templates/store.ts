import { and, asc, count, desc, eq } from "drizzle-orm";
import { assets, templates, templateVersions, type Template, type TemplateVersion } from "@/db/schema";
import type { Database } from "@/db/types";
import { BUILT_IN_TEMPLATES } from "./built-in";
import { normalizeTemplateContent, templateContentSchema, type TemplateContent } from "./fields";
import { planTemplateSave } from "./versioning";

/*
 * Template persistence. Every function takes the database as a parameter so
 * the app and the seed script share one implementation. Callers check roles
 * first (canManageTemplates / canEditTemplate); these functions enforce the
 * data rules: content is validated, built-ins are never edited, and changed
 * content always lands as a new, immutable version.
 */

export type TemplateSummary = Template & { fieldCount: number; assetCount: number };

export type TemplateWithVersion = { template: Template; version: TemplateVersion };

export function contentOf(version: Pick<TemplateVersion, "name" | "description" | "category" | "fields">): TemplateContent {
  return {
    name: version.name,
    description: version.description,
    category: version.category,
    fields: version.fields,
  };
}

/** Built-ins in their shipped order (IT equipment first), then custom templates by name. */
function builtInRank(template: Template): number {
  if (!template.isBuiltIn) return BUILT_IN_TEMPLATES.length;
  const index = BUILT_IN_TEMPLATES.findIndex((t) => t.slug === template.slug);
  return index === -1 ? BUILT_IN_TEMPLATES.length - 1 : index;
}

/** All templates, built-ins first, with their latest field count and how many assets use them. */
export async function listTemplates(db: Database): Promise<TemplateSummary[]> {
  const rows = await db
    .select({ template: templates, fields: templateVersions.fields })
    .from(templates)
    .innerJoin(
      templateVersions,
      and(eq(templateVersions.templateId, templates.id), eq(templateVersions.version, templates.currentVersion)),
    )
    .orderBy(desc(templates.isBuiltIn), asc(templates.name));

  const usage = await db
    .select({ templateId: assets.templateId, n: count() })
    .from(assets)
    .groupBy(assets.templateId);
  const usageById = new Map(usage.map((u) => [u.templateId, u.n]));

  return rows
    .map(({ template, fields }) => ({
      ...template,
      fieldCount: fields.length,
      assetCount: usageById.get(template.id) ?? 0,
    }))
    .sort((a, b) => builtInRank(a) - builtInRank(b));
}

/** A template with one of its versions (the latest when `version` is omitted). */
export async function getTemplate(db: Database, id: string, version?: number): Promise<TemplateWithVersion | null> {
  const [template] = await db.select().from(templates).where(eq(templates.id, id)).limit(1);
  if (!template) return null;
  const [row] = await db
    .select()
    .from(templateVersions)
    .where(and(eq(templateVersions.templateId, id), eq(templateVersions.version, version ?? template.currentVersion)))
    .limit(1);
  return row ? { template, version: row } : null;
}

/** Every version of a template, newest first, with how many assets were registered on each. */
export async function listTemplateVersions(db: Database, id: string) {
  const versions = await db
    .select()
    .from(templateVersions)
    .where(eq(templateVersions.templateId, id))
    .orderBy(desc(templateVersions.version));
  const usage = await db
    .select({ version: assets.templateVersion, n: count() })
    .from(assets)
    .where(eq(assets.templateId, id))
    .groupBy(assets.templateVersion);
  const usageByVersion = new Map(usage.map((u) => [u.version, u.n]));
  return versions.map((v) => ({ ...v, assetCount: usageByVersion.get(v.version) ?? 0 }));
}

type CreateOptions = {
  actorId: string | null;
  isBuiltIn?: boolean;
  slug?: string;
  duplicatedFromId?: string | null;
};

/** Creates a template and its first version in one transaction. */
export async function createTemplate(db: Database, input: TemplateContent, options: CreateOptions): Promise<Template> {
  const content = normalizeTemplateContent(templateContentSchema.parse(input));
  return db.transaction(async (tx) => {
    const [template] = await tx
      .insert(templates)
      .values({
        slug: options.slug ?? null,
        name: content.name,
        description: content.description,
        category: content.category,
        isBuiltIn: options.isBuiltIn ?? false,
        currentVersion: 1,
        duplicatedFromId: options.duplicatedFromId ?? null,
        createdById: options.actorId,
      })
      .returning();
    await tx.insert(templateVersions).values({ templateId: template.id, version: 1, ...content, createdById: options.actorId });
    return template;
  });
}

export type SaveTemplateResult = { template: Template; version: number; changed: boolean };

/**
 * Saves new content for a custom template. Unchanged content is a no-op;
 * changed content becomes the next version. The template row is locked so two
 * editors cannot both create "version 3".
 */
export async function saveTemplateVersion(
  db: Database,
  id: string,
  input: TemplateContent,
  options: { actorId: string | null; allowBuiltIn?: boolean },
): Promise<SaveTemplateResult> {
  const content = normalizeTemplateContent(templateContentSchema.parse(input));
  return db.transaction(async (tx) => {
    const [template] = await tx.select().from(templates).where(eq(templates.id, id)).for("update");
    if (!template) throw new TemplateNotFoundError(id);
    const [latest] = await tx
      .select()
      .from(templateVersions)
      .where(and(eq(templateVersions.templateId, id), eq(templateVersions.version, template.currentVersion)));

    // Only the seed may add versions to a built-in (when the shipped definition changes).
    const plan = planTemplateSave(
      { isBuiltIn: template.isBuiltIn && !options.allowBuiltIn, currentVersion: template.currentVersion, content: contentOf(latest) },
      content,
    );
    if (plan.kind === "unchanged") return { template, version: plan.version, changed: false };

    await tx.insert(templateVersions).values({ templateId: id, version: plan.version, ...content, createdById: options.actorId });
    const [updated] = await tx
      .update(templates)
      .set({
        name: content.name,
        description: content.description,
        category: content.category,
        currentVersion: plan.version,
        updatedAt: new Date(),
      })
      .where(eq(templates.id, id))
      .returning();
    return { template: updated, version: plan.version, changed: true };
  });
}

export class TemplateNotFoundError extends Error {
  constructor(id: string) {
    super(`Template ${id} was not found`);
    this.name = "TemplateNotFoundError";
  }
}
