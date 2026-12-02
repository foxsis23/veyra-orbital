import type { ReactNode } from "react";
import { cn } from "../../../lib/cn";
import { fieldIds } from "./fieldA11y";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={fieldIds(id).error} className="flex items-baseline gap-2xs text-step--1 text-sunrise">
      <span
        aria-hidden="true"
        className="inline-block size-1 shrink-0 translate-y-[-0.15em] rounded-pill bg-sunrise"
      />
      {message}
    </p>
  );
}

interface FieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}

/** Label above, control, then hint and inline error (both wired via `aria-describedby`). */
export function Field({ id, label, hint, error, className, children }: FieldProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2xs", className)}>
      <label htmlFor={id} className="text-step--1 text-ink-muted">
        {label}
      </label>
      {children}
      {hint && (
        <p id={fieldIds(id).hint} className="text-step--1 text-ink-faint">
          {hint}
        </p>
      )}
      <FieldError id={id} message={error} />
    </div>
  );
}
