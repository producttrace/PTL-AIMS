import type { FieldDefinition, FieldType, FieldVisibility, TemplateContent } from "./fields";

/*
 * Built-in starter templates, shipped by the seed (CLAUDE.md, Asset templates).
 * They can be used as they are or duplicated, never edited in place. Field
 * visibility follows the privacy table: make and model are public, serial
 * numbers are for technicians and staff, money is staff only.
 */

export type BuiltInTemplate = TemplateContent & { slug: string };

function field(
  key: string,
  label: string,
  type: FieldType,
  visibility: FieldVisibility,
  extra: Partial<Pick<FieldDefinition, "required" | "options" | "helpText">> = {},
): FieldDefinition {
  return {
    key,
    label,
    type,
    visibility,
    required: extra.required ?? false,
    options: extra.options ?? [],
    helpText: extra.helpText ?? "",
  };
}

const purchaseCost = field("purchase_cost", "Purchase cost (KES)", "number", "staff", {
  helpText: "Price paid, in Kenyan shillings, before tax.",
});
const supplier = field("supplier", "Supplier", "text", "staff");
const warrantyEnd = field("warranty_end", "Warranty end", "date", "technician");

export const BUILT_IN_TEMPLATES: readonly BuiltInTemplate[] = [
  {
    slug: "it-equipment",
    name: "IT equipment",
    description: "Laptops, desktops, monitors and other computing hardware.",
    category: "IT equipment",
    fields: [
      field("make", "Make", "text", "public", { required: true, helpText: "Manufacturer, e.g. HP, Dell, Lenovo." }),
      field("model", "Model", "text", "public", { required: true }),
      field("device_type", "Device type", "select", "public", {
        required: true,
        options: ["Laptop", "Desktop", "Monitor", "Printer", "Server", "Network device", "Other"],
      }),
      field("serial_number", "Serial number", "text", "technician", { required: true }),
      field("processor", "Processor", "text", "technician"),
      field("ram_gb", "Memory (GB)", "number", "technician"),
      field("storage_gb", "Storage (GB)", "number", "technician"),
      field("operating_system", "Operating system", "text", "technician"),
      warrantyEnd,
      purchaseCost,
      supplier,
    ],
  },
  {
    slug: "phone-tablet",
    name: "Phone or tablet",
    description: "Mobile phones, tablets and other handheld devices.",
    category: "Phones and tablets",
    fields: [
      field("make", "Make", "text", "public", { required: true }),
      field("model", "Model", "text", "public", { required: true }),
      field("device_type", "Device type", "select", "public", { required: true, options: ["Phone", "Tablet", "Handheld scanner"] }),
      field("imei", "IMEI", "text", "technician", { helpText: "15 digits. Dial *#06# on the device to show it." }),
      field("serial_number", "Serial number", "text", "technician"),
      field("phone_number", "Phone number (SIM)", "text", "staff"),
      field("storage_gb", "Storage (GB)", "number", "technician"),
      warrantyEnd,
      purchaseCost,
    ],
  },
  {
    slug: "vehicle",
    name: "Vehicle",
    description: "Cars, vans, trucks and motorcycles in the fleet.",
    category: "Vehicles",
    fields: [
      field("make", "Make", "text", "public", { required: true }),
      field("model", "Model", "text", "public", { required: true }),
      field("registration_number", "Registration number", "text", "technician", { required: true, helpText: "Number plate, e.g. KDA 123A." }),
      field("chassis_number", "Chassis number (VIN)", "text", "technician", { required: true }),
      field("engine_number", "Engine number", "text", "technician"),
      field("year", "Year of manufacture", "number", "public"),
      field("fuel_type", "Fuel type", "select", "technician", { options: ["Petrol", "Diesel", "Hybrid", "Electric"] }),
      field("odometer_km", "Odometer at registration (km)", "number", "technician"),
      field("insurance_expiry", "Insurance expiry", "date", "staff"),
      purchaseCost,
    ],
  },
  {
    slug: "furniture",
    name: "Furniture",
    description: "Desks, chairs, cabinets and other office furniture.",
    category: "Furniture",
    fields: [
      field("furniture_type", "Type", "select", "public", {
        required: true,
        options: ["Desk", "Chair", "Table", "Cabinet", "Shelf", "Sofa", "Other"],
      }),
      field("material", "Material", "select", "public", { options: ["Wood", "Metal", "Plastic", "Fabric", "Glass", "Mixed"] }),
      field("colour", "Colour", "text", "public"),
      field("dimensions", "Dimensions", "text", "technician", { helpText: "Width × depth × height in cm." }),
      purchaseCost,
      supplier,
    ],
  },
  {
    slug: "general-equipment",
    name: "General equipment",
    description: "Anything else: tools, appliances, lab or workshop equipment.",
    category: "General equipment",
    fields: [
      field("make", "Make", "text", "public"),
      field("model", "Model", "text", "public"),
      field("serial_number", "Serial number", "text", "technician"),
      field("requires_servicing", "Needs regular servicing", "boolean", "technician"),
      warrantyEnd,
      purchaseCost,
    ],
  },
];
