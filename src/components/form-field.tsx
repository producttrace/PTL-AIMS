import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  label: ReactNode;
  required?: boolean;
  help?: ReactNode;
  error?: string;
  /** Extra content beside the label, such as a visibility badge. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** Label, control, help text and error for one form field. Errors pair an icon with words. */
export function FormField({ id, label, required, help, error, aside, className, children }: Props) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-start justify-between gap-2">
        <Label htmlFor={id} className="min-w-0 pt-0.5 leading-snug">
          <span>
            {label}
            {required ? (
              <span className="ml-0.5 text-muted-foreground" aria-hidden>
                *
              </span>
            ) : null}
            {required ? <span className="sr-only"> (required)</span> : null}
          </span>
        </Label>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden /> {error}
        </p>
      ) : help ? (
        <p id={`${id}-help`} className="text-xs text-muted-foreground">
          {help}
        </p>
      ) : null}
    </div>
  );
}

/** aria props that tie a control to its FormField's error or help text. */
export function describedBy(id: string, error?: string, help?: unknown) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : help ? `${id}-help` : undefined,
  } as const;
}
