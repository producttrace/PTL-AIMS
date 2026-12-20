"use client";

import { useState } from "react";
import { Boxes, Printer } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

type PickerAsset = { assetId: string; name: string; department: string };

/** Pick assets, then open the print sheet with their IDs (a plain GET, so it also works as a link). */
export function LabelPicker({ assets, max }: { assets: PickerAsset[]; max: number }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());

  if (!assets.length) {
    return <EmptyState icon={Boxes}>No assets match. Clear the filter or register an asset first.</EmptyState>;
  }

  const allChecked = selected.size === assets.length;
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const tooMany = selected.size > max;
  // Keep the list order, not the click order.
  const ids = assets.map((a) => a.assetId).filter((id) => selected.has(id));

  return (
    <form action="/print/labels" method="get" className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <label className="flex h-12 items-center gap-3 border-b border-border bg-muted/50 px-4 text-sm font-medium">
          <Checkbox
            checked={allChecked ? true : selected.size ? "indeterminate" : false}
            onCheckedChange={(on) => setSelected(on === true ? new Set(assets.map((a) => a.assetId)) : new Set())}
            aria-label="Select all assets shown"
          />
          Select all ({assets.length})
        </label>
        <ul className="divide-y divide-border">
          {assets.map((asset) => (
            <li key={asset.assetId}>
              <label className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm hover:bg-muted/40">
                <Checkbox checked={selected.has(asset.assetId)} onCheckedChange={(on) => toggle(asset.assetId, on === true)} />
                <span className="w-28 shrink-0 font-mono">{asset.assetId}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{asset.name}</span>
                <span className="hidden truncate text-muted-foreground sm:block">{asset.department}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      {ids.map((id) => (
        <input key={id} type="hidden" name="id" value={id} />
      ))}

      <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/95 p-3 shadow-sm backdrop-blur">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {tooMany ? `Choose ${max} or fewer.` : `${selected.size} selected`}
        </p>
        <Button type="submit" size="lg" className="h-11" disabled={!selected.size || tooMany}>
          <Printer /> {selected.size === 1 ? "Print 1 label" : selected.size ? `Print ${selected.size} labels` : "Print labels"}
        </Button>
      </div>
    </form>
  );
}
