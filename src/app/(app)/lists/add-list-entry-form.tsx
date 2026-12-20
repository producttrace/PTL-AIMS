"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LIST_LABELS, type ListKind } from "@/lib/lists/kinds";
import { addListEntryAction } from "./actions";

export function AddListEntryForm({ kind }: { kind: ListKind }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { singular, max } = LIST_LABELS[kind];
  const id = `add-${kind}`;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await addListEntryAction({ kind, name });
      if (!result.ok) {
        setError(result.error);
        inputRef.current?.focus();
        return;
      }
      toast.success(`Added “${result.entry.name}”`);
      setName("");
      router.refresh();
      inputRef.current?.focus();
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-1.5">
      <Label htmlFor={id}>Add a {singular.toLowerCase()}</Label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={id}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={max}
          autoComplete="off"
          placeholder={kind === "department" ? "e.g. Finance" : "e.g. Head Office, Room 210"}
          className="h-11"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <Button type="submit" size="lg" className="h-11" disabled={pending || !name.trim()}>
          {pending ? <Loader2 className="animate-spin" /> : <Plus />} Add
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
