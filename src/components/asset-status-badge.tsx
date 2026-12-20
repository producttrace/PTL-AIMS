import { Archive, CircleCheck, CircleSlash, Wrench, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type AssetStatus } from "@/lib/assets/core";

const STATUS_STYLE: Record<AssetStatus, { variant: "good" | "info" | "neutral"; icon: LucideIcon }> = {
  active: { variant: "good", icon: CircleCheck },
  in_storage: { variant: "neutral", icon: Archive },
  in_maintenance: { variant: "info", icon: Wrench },
  retired: { variant: "neutral", icon: CircleSlash },
};

/** Status with colour, icon and word together (DESIGN.md: never colour alone). */
export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  const { variant, icon: Icon } = STATUS_STYLE[status];
  return (
    <Badge variant={variant}>
      <Icon aria-hidden /> {STATUS_LABELS[status]}
    </Badge>
  );
}
