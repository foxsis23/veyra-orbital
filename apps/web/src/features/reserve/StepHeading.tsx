import { useEffect, useRef, type ReactNode } from "react";
import { focusAndRevealStep } from "./revealStep";

interface StepHeadingProps {
  id: string;
  index: number;
  title: string;
  children?: ReactNode;
  /** Focus the heading when it mounts (on step changes, never on first load). */
  autoFocus: boolean;
}

/** Step title. Receives focus on step change so keyboard and screen reader users land on it. */
export function StepHeading({ id, index, title, children, autoFocus }: StepHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  // Read once: a step's heading should only grab focus as it arrives.
  const focusOnMount = useRef(autoFocus);

  useEffect(() => {
    if (focusOnMount.current) focusAndRevealStep(ref.current, areaRef.current);
  }, []);

  return (
    <div ref={areaRef} className="flex flex-col gap-xs">
      <p className="eyebrow text-ink-faint tabular-nums">
        Step {index + 1} <span aria-hidden="true">/</span> 4
      </p>
      <h2 ref={ref} id={id} tabIndex={-1} className="text-step-3 text-ink focus:outline-none">
        {title}
      </h2>
      {children && <p className="max-w-measure text-ink-muted">{children}</p>}
    </div>
  );
}
