"use client";

import { useActionState } from "react";
import { CircleAlert, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lookupAssetAction, type LookupState } from "./actions";

export function AssetLookupForm() {
  const [state, formAction, pending] = useActionState<LookupState, FormData>(lookupAssetAction, {});
  return (
    <form action={formAction} className="space-y-2">
      <Label htmlFor="assetId">Or look up by Asset ID</Label>
      <div className="flex gap-2">
        <Input
          id="assetId"
          name="assetId"
          defaultValue={state.value}
          placeholder="AST-000001"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "assetId-error" : undefined}
          className="h-11 font-mono"
        />
        <Button type="submit" size="lg" className="h-11" disabled={pending}>
          <Search /> {pending ? "Finding…" : "Find"}
        </Button>
      </div>
      {state.error ? (
        <p id="assetId-error" role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <CircleAlert className="size-4 shrink-0" /> {state.error}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">The number alone works too: 1 finds AST-000001.</p>
      )}
    </form>
  );
}
