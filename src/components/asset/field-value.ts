import type { AssetFieldView } from "@/lib/assets/view";
import { formatCalendarDate, formatNumber } from "@/lib/format";

/** A template field's value as text, by field type. */
export function formatFieldValue(field: AssetFieldView): string {
  if (field.value === null) return "Not recorded";
  switch (field.type) {
    case "boolean":
      return field.value ? "Yes" : "No";
    case "number":
      return typeof field.value === "number" ? formatNumber(field.value) : String(field.value);
    case "date":
      return formatCalendarDate(String(field.value));
    default:
      return String(field.value);
  }
}
