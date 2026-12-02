import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

interface SectionLabelProps {
  /** Optional chapter index, e.g. "01". */
  index?: string;
  className?: string;
  children: ReactNode;
}

/** Small tracked-caps eyebrow that introduces a section: `01 ── The journey`. */
export function SectionLabel({ index, className, children }: SectionLabelProps) {
  return (
    <p className={cn("eyebrow flex items-center gap-4 text-ink-muted", className)}>
      {index && <span className="text-ink tabular-nums">{index}</span>}
      {index && <span aria-hidden="true" className="h-px w-10 bg-line-strong" />}
      <span>{children}</span>
    </p>
  );
}
