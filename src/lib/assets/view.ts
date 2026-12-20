import type { Viewer } from "@/lib/roles";
import type { FieldDefinition, FieldType, FieldVisibility, TemplateValue, TemplateValues } from "@/lib/templates/fields";
import type { AssetCondition, AssetStatus } from "./core";

/*
 * Role-based asset views (CLAUDE.md, Privacy). Every screen that shows an
 * asset goes through toAssetView, on the server, so fields a viewer may not
 * see are never sent to the browser. When in doubt, hide it from public.
 */

/** The stored asset, as read from the database. */
export type AssetRecord = {
  assetId: string;
  name: string;
  category: string;
  condition: AssetCondition;
  status: AssetStatus;
  department: string;
  homeLocation: string;
  currentLocation: string;
  custodianName: string | null;
  custodianContact: string | null;
  acquisitionDate: string | null;
  templateValues: TemplateValues;
  createdAt: Date;
  /** When the asset was last physically verified, from its history. */
  lastVerifiedAt: Date | null;
};

export type AssetFieldView = {
  key: string;
  label: string;
  type: FieldType;
  visibility: FieldVisibility;
  value: TemplateValue | null;
};

export type AssetView = {
  viewer: Viewer;
  assetId: string;
  name: string;
  category: string;
  condition: AssetCondition;
  status: AssetStatus;
  department: string;
  /** Technician and up. */
  location?: { home: string; current: string };
  /** Technician and up, including contact details (so technicians can reach the custodian). */
  custodian?: { name: string | null; contact?: string | null };
  /** Staff and admin only. */
  acquisitionDate?: string | null;
  registeredAt?: Date;
  /** Template fields this viewer may see, in template order. */
  fields: AssetFieldView[];
  /** Shown to everyone; public viewers get this date instead of the history. */
  lastVerifiedAt: Date | null;
  /** Public viewers only get the "last verified" date, never the history. */
  canSeeHistory: boolean;
};

const VISIBLE_TO: Record<Viewer, readonly FieldVisibility[]> = {
  public: ["public"],
  technician: ["public", "technician"],
  staff: ["public", "technician", "staff"],
  admin: ["public", "technician", "staff"],
};

/** True when a template field with this visibility may be shown to the viewer. */
export function canSeeField(viewer: Viewer, visibility: FieldVisibility): boolean {
  return VISIBLE_TO[viewer].includes(visibility);
}

export function toAssetView(asset: AssetRecord, fields: readonly FieldDefinition[], viewer: Viewer): AssetView {
  const isPublic = viewer === "public";
  const isStaff = viewer === "staff" || viewer === "admin";

  const view: AssetView = {
    viewer,
    assetId: asset.assetId,
    name: asset.name,
    category: asset.category,
    condition: asset.condition,
    status: asset.status,
    department: asset.department,
    fields: fields
      .filter((field) => canSeeField(viewer, field.visibility))
      .map((field) => ({
        key: field.key,
        label: field.label,
        type: field.type,
        visibility: field.visibility,
        value: asset.templateValues[field.key] ?? null,
      })),
    lastVerifiedAt: asset.lastVerifiedAt,
    canSeeHistory: !isPublic,
  };

  if (!isPublic) {
    view.location = { home: asset.homeLocation, current: asset.currentLocation };
    view.custodian = { name: asset.custodianName, contact: asset.custodianContact };
  }
  if (isStaff) {
    view.acquisitionDate = asset.acquisitionDate;
    view.registeredAt = asset.createdAt;
  }
  return view;
}
