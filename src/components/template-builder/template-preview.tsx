import { CalendarDays, ChevronDown, Hash } from "lucide-react";
import { VisibilityBadge } from "@/components/visibility-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TemplateContent } from "@/lib/templates/fields";

/** A non-interactive picture of the register form a template will produce. */
export function TemplatePreview({ content }: { content: TemplateContent }) {
  const fields = content.fields.filter((f) => f.label.trim());
  return (
    <Card className="rounded-xl bg-muted/30 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-medium">{content.name.trim() || "Untitled template"} details</CardTitle>
        <CardDescription>{content.category.trim() ? `Category: ${content.category}` : "No default category yet"}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4" aria-hidden>
        {fields.length === 0 ? (
          <p className="text-sm text-muted-foreground">Give a field a label to see it here.</p>
        ) : (
          fields.map((field, i) => (
            <div key={`${field.key}-${i}`} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  {field.label}
                  {field.required && field.type !== "boolean" ? <span className="text-muted-foreground">*</span> : null}
                </span>
                <VisibilityBadge visibility={field.visibility} short />
              </div>
              <PreviewControl type={field.type} options={field.options} />
              {field.helpText ? <p className="text-xs text-muted-foreground">{field.helpText}</p> : null}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function PreviewControl({ type, options }: { type: TemplateContent["fields"][number]["type"]; options: string[] }) {
  const box = "flex h-10 items-center justify-between rounded-lg border border-input bg-background px-3 text-sm text-muted-foreground";
  switch (type) {
    case "boolean":
      return (
        <div className={box}>
          <span className="flex items-center gap-2">
            <span className="size-4 rounded-sm border border-input" /> Yes
          </span>
        </div>
      );
    case "select":
      return (
        <div className={box}>
          <span className="truncate">{options.length ? options.join(" / ") : "No options yet"}</span>
          <ChevronDown className="size-4 shrink-0" />
        </div>
      );
    case "date":
      return (
        <div className={box}>
          dd/mm/yyyy <CalendarDays className="size-4" />
        </div>
      );
    case "number":
      return (
        <div className={box}>
          0 <Hash className="size-4" />
        </div>
      );
    default:
      return <div className={box} />;
  }
}
