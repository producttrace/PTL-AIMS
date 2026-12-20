import { describe, expect, it } from "vitest";
import { BUILT_IN_TEMPLATES } from "./built-in";
import {
  blankField,
  buildValuesSchema,
  compactValues,
  DEFAULT_FIELD_VISIBILITY,
  keyFromLabel,
  normalizeTemplateContent,
  templateContentSchema,
  type FieldDefinition,
  type TemplateContent,
} from "./fields";

const fields: FieldDefinition[] = [
  { key: "serial_number", label: "Serial number", type: "text", required: true, options: [], helpText: "", visibility: "technician" },
  { key: "ram_gb", label: "Memory (GB)", type: "number", required: false, options: [], helpText: "", visibility: "technician" },
  { key: "warranty_end", label: "Warranty end", type: "date", required: false, options: [], helpText: "", visibility: "technician" },
  { key: "device_type", label: "Device type", type: "select", required: true, options: ["Laptop", "Desktop"], helpText: "", visibility: "public" },
  { key: "encrypted", label: "Disk encrypted", type: "boolean", required: false, options: [], helpText: "", visibility: "staff" },
];

const template = (overrides: Partial<TemplateContent> = {}): TemplateContent => ({
  name: "Lab kit",
  description: "",
  category: "General equipment",
  fields,
  ...overrides,
});

describe("buildValuesSchema", () => {
  const schema = buildValuesSchema(fields);

  it("accepts and types valid values", () => {
    const result = schema.parse({
      serial_number: "  5CG123  ",
      ram_gb: "16",
      warranty_end: "2028-01-31",
      device_type: "Laptop",
      encrypted: true,
    });
    expect(result).toEqual({ serial_number: "5CG123", ram_gb: 16, warranty_end: "2028-01-31", device_type: "Laptop", encrypted: true });
  });

  it("requires required fields, including when sent blank", () => {
    const result = schema.safeParse({ serial_number: "   ", device_type: "" });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(result.error!.issues.map((i) => [i.path.join("."), i.message]));
    expect(messages.serial_number).toBe("Serial number is required");
    expect(messages.device_type).toBe("Device type is required");
  });

  it("lets optional fields be left blank and drops them before storing", () => {
    const result = schema.parse({ serial_number: "X1", device_type: "Desktop", ram_gb: "", warranty_end: "" });
    expect(compactValues(result)).toEqual({ serial_number: "X1", device_type: "Desktop", encrypted: false });
  });

  it("rejects values of the wrong type or outside the options", () => {
    expect(schema.safeParse({ serial_number: "X", device_type: "Toaster" }).success).toBe(false);
    expect(schema.safeParse({ serial_number: "X", device_type: "Laptop", ram_gb: "lots" }).success).toBe(false);
    expect(schema.safeParse({ serial_number: "X", device_type: "Laptop", warranty_end: "31/01/2028" }).success).toBe(false);
    expect(schema.safeParse({ serial_number: "X", device_type: "Laptop", encrypted: "maybe" }).success).toBe(false);
  });

  it("rejects fields the template does not define", () => {
    const result = schema.safeParse({ serial_number: "X", device_type: "Laptop", purchase_cost: 1 });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0].code).toBe("unrecognized_keys");
  });

  it("validates every built-in template's own definition", () => {
    for (const builtIn of BUILT_IN_TEMPLATES) {
      expect(() => templateContentSchema.parse(builtIn), builtIn.name).not.toThrow();
    }
  });
});

describe("templateContentSchema", () => {
  it("rejects duplicate keys and names the clash", () => {
    const result = templateContentSchema.safeParse(template({ fields: [fields[0], { ...fields[1], key: "serial_number" }] }));
    expect(result.success).toBe(false);
    expect(result.error!.issues[0].path).toEqual(["fields", 1, "key"]);
  });

  it("rejects keys that would shadow core asset fields", () => {
    const result = templateContentSchema.safeParse(template({ fields: [{ ...fields[0], key: "custodian_name" }] }));
    expect(result.success).toBe(false);
  });

  it("requires options on choice fields, without duplicates", () => {
    expect(templateContentSchema.safeParse(template({ fields: [{ ...fields[3], options: [] }] })).success).toBe(false);
    expect(templateContentSchema.safeParse(template({ fields: [{ ...fields[3], options: ["A", "a"] }] })).success).toBe(false);
  });

  it("requires at least one field", () => {
    expect(templateContentSchema.safeParse(template({ fields: [] })).success).toBe(false);
  });

  it("normalises options and required flags that do not apply", () => {
    const normal = normalizeTemplateContent(
      template({ fields: [{ ...fields[0], options: ["stray"] }, { ...fields[4], required: true }] }),
    );
    expect(normal.fields[0].options).toEqual([]);
    expect(normal.fields[1].required).toBe(false);
  });
});

describe("builder helpers", () => {
  it("defaults new fields to staff-only visibility, never public", () => {
    expect(DEFAULT_FIELD_VISIBILITY).toBe("staff");
    expect(blankField().visibility).toBe("staff");
  });

  it("suggests safe keys from labels", () => {
    expect(keyFromLabel("Warranty end")).toBe("warranty_end");
    expect(keyFromLabel("Purchase cost (KES)")).toBe("purchase_cost_kes");
    expect(keyFromLabel("2nd owner")).toBe("field_2nd_owner");
    expect(keyFromLabel("Café zone")).toBe("cafe_zone");
    expect(keyFromLabel("Name")).toBe("name_detail");
    expect(keyFromLabel("!!!")).toBe("");
  });
});
