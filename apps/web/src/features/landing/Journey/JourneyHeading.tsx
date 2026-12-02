import { cn } from "../../../lib/cn";
import { JOURNEY } from "./chapters";

/** The section heading, set as a quiet eyebrow (the chapters carry the display type). */
export function JourneyHeading({ className }: { className?: string }) {
  return (
    <h2
      id="journey-title"
      className={cn("eyebrow flex items-center gap-xs text-ink-muted", className)}
    >
      <span aria-hidden="true" className="h-px w-8 bg-sunrise-dim" />
      {JOURNEY.title}
    </h2>
  );
}
