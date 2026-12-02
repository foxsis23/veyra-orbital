import { m } from "motion/react";
import type { ReactNode } from "react";
import { DURATION, EASE_OUT_QUINT, useReducedMotion } from "../../lib/motion";

interface FadeInProps {
  /** Seconds after entering the viewport. */
  delay?: number;
  className?: string;
  children: ReactNode;
}

/** Pixels the content rises as it fades in: felt more than seen. */
const RISE_PX = 24;

/**
 * Fades (and lifts a touch) the first time it scrolls into view.
 * Under reduced motion the content is simply there: no fade, no transform.
 */
export function FadeIn({ delay = 0, className, children }: FadeInProps) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return <div className={className}>{children}</div>;
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: RISE_PX }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: DURATION.slow, ease: EASE_OUT_QUINT, delay }}
    >
      {children}
    </m.div>
  );
}
