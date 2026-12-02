import { cn } from "../../../lib/cn";

/** Shared look for text inputs, selects and textareas. Invalid state keys off `aria-invalid`. */
export const controlClass = cn(
  "w-full min-h-12 rounded-card border border-line bg-space-raised/60 px-s py-xs text-step-0 text-ink",
  "placeholder:text-ink-faint",
  "transition-[border-color,background-color] duration-(--duration-feedback) ease-out-quint",
  // Focus ring comes from the global :focus-visible style.
  "hover:border-line-strong focus:border-ink-muted focus:bg-space-raised",
  "aria-invalid:border-sunrise/70",
);

export interface FieldIds {
  hint: string;
  error: string;
}

export function fieldIds(id: string): FieldIds {
  return { hint: `${id}-hint`, error: `${id}-error` };
}

/** `aria-describedby` for a control: its hint and, when present, its error. */
export function describedBy(id: string, { hint, error }: { hint?: boolean; error?: boolean }) {
  const ids = fieldIds(id);
  const list = [hint ? ids.hint : undefined, error ? ids.error : undefined].filter(Boolean);
  return list.length > 0 ? list.join(" ") : undefined;
}
