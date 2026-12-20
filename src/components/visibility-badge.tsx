import { Eye, Lock, Wrench, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { VISIBILITY_LABELS, type FieldVisibility } from "@/lib/templates/fields";

const ICONS: Record<FieldVisibility, LucideIcon> = { public: Eye, technician: Wrench, staff: Lock };
const SHORT: Record<FieldVisibility, string> = { public: "Public", technician: "Technicians", staff: "Staff only" };

/** Who can see a template field on a scan. */
export function VisibilityBadge({ visibility, short = false }: { visibility: FieldVisibility; short?: boolean }) {
  const Icon = ICONS[visibility];
  return (
    <Badge variant={visibility === "public" ? "outline" : "neutral"} title={VISIBILITY_LABELS[visibility]}>
      <Icon aria-hidden /> {short ? SHORT[visibility] : VISIBILITY_LABELS[visibility]}
    </Badge>
  );
}
