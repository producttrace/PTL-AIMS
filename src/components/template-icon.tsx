import { Armchair, Car, LayoutTemplate, Laptop, Smartphone, Wrench, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "it-equipment": Laptop,
  "phone-tablet": Smartphone,
  vehicle: Car,
  furniture: Armchair,
  "general-equipment": Wrench,
};

/** Icon tile for a template: built-ins by slug, custom templates get a generic one. */
export function TemplateIcon({ slug, className }: { slug: string | null; className?: string }) {
  const Icon = (slug && ICONS[slug]) || LayoutTemplate;
  return (
    <span className={cn("flex size-10 items-center justify-center rounded-lg bg-muted", className)} aria-hidden>
      <Icon className="size-5 text-foreground" />
    </span>
  );
}
