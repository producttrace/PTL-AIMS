import { describe, expect, it } from "vitest";
import type { TemplateContent } from "./fields";
import { canEditTemplate, canManageTemplates, duplicateName, planTemplateSave, sameTemplateContent } from "./versioning";

const v1: TemplateContent = {
  name: "Radios",
  description: "Two-way radios",
  category: "General equipment",
  fields: [
    { key: "serial_number", label: "Serial number", type: "text", required: true, options: [], helpText: "", visibility: "technician" },
  ],
};

describe("planTemplateSave", () => {
  const current = { isBuiltIn: false, currentVersion: 1, content: v1 };

  it("does nothing when the content is unchanged", () => {
    expect(planTemplateSave(current, structuredClone(v1))).toEqual({ kind: "unchanged", version: 1 });
  });

  it("creates the next version when a field is added", () => {
    const next = { ...v1, fields: [...v1.fields, { ...v1.fields[0], key: "channel", label: "Channel" }] };
    expect(planTemplateSave(current, next)).toEqual({ kind: "new-version", version: 2 });
  });

  it("creates a new version for any change, even a label or visibility", () => {
    expect(planTemplateSave(current, { ...v1, fields: [{ ...v1.fields[0], label: "Serial no." }] }).kind).toBe("new-version");
    expect(planTemplateSave(current, { ...v1, fields: [{ ...v1.fields[0], visibility: "public" }] }).kind).toBe("new-version");
    expect(planTemplateSave({ ...current, currentVersion: 7 }, { ...v1, name: "Handheld radios" })).toEqual({
      kind: "new-version",
      version: 8,
    });
  });

  it("treats field order as part of the content", () => {
    const two = { ...v1, fields: [v1.fields[0], { ...v1.fields[0], key: "channel", label: "Channel" }] };
    const swapped = { ...two, fields: [two.fields[1], two.fields[0]] };
    expect(sameTemplateContent(two, swapped)).toBe(false);
  });

  it("never edits a built-in template in place", () => {
    expect(() => planTemplateSave({ ...current, isBuiltIn: true }, { ...v1, name: "Changed" })).toThrow(/Duplicate/);
  });
});

describe("template permissions", () => {
  it("lets only admin and staff manage templates", () => {
    expect(canManageTemplates("admin")).toBe(true);
    expect(canManageTemplates("staff")).toBe(true);
    expect(canManageTemplates("technician")).toBe(false);
    expect(canManageTemplates("public")).toBe(false);
  });

  it("allows editing custom templates only", () => {
    expect(canEditTemplate({ isBuiltIn: false }, "staff")).toBe(true);
    expect(canEditTemplate({ isBuiltIn: true }, "admin")).toBe(false);
    expect(canEditTemplate({ isBuiltIn: false }, "technician")).toBe(false);
  });

  it("names duplicates without stacking suffixes", () => {
    expect(duplicateName("Vehicle")).toBe("Vehicle (copy)");
    expect(duplicateName("Vehicle (copy)")).toBe("Vehicle (copy)");
  });
});
