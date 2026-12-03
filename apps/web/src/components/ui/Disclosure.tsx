import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { DURATION, EASE_OUT_QUINT, useReducedMotion } from "../../lib/motion";
import { cn } from "../../lib/cn";

/** Element ids that tie a disclosure button to its panel (aria-controls / aria-labelledby). */
export interface DisclosureIds {
  readonly button: string;
  readonly panel: string;
}

/**
 * Plus that turns into a minus: the vertical bar folds away when open; a quarter
 * turn on hover. Lives inside a `group` button that carries `aria-expanded`.
 */
export function DisclosureIcon({ open, className }: { open: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative ml-auto block size-4 shrink-0 self-center transition-transform duration-(--duration-quick) ease-out-expo group-hover:rotate-90 group-aria-expanded:group-hover:rotate-0 motion-reduce:transition-none",
        className,
      )}
    >
      <span className="absolute inset-x-0 top-1/2 h-px bg-current" />
      <span
        className={`absolute inset-y-0 left-1/2 w-px bg-current transition-transform duration-(--duration-feedback) ease-out-quint motion-reduce:transition-none ${open ? "scale-y-0" : "scale-y-100"}`}
      />
    </span>
  );
}

interface DisclosurePanelProps {
  ids: DisclosureIds;
  open: boolean;
  children: ReactNode;
}

/**
 * The region a disclosure button controls. Mounted only while open; its height
 * opens and closes with Motion, or not at all under reduced motion.
 */
export function DisclosurePanel({ ids, open, children }: DisclosurePanelProps) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) {
    return open ? (
      <div id={ids.panel} role="region" aria-labelledby={ids.button}>
        {children}
      </div>
    ) : null;
  }
  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          key="panel"
          id={ids.panel}
          role="region"
          aria-labelledby={ids.button}
          className="overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: DURATION.quick, ease: EASE_OUT_QUINT }}
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
