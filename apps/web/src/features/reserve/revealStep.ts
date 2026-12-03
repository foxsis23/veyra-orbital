import { getSmoothScroller, prefersReducedMotion } from "../../lib/motion";

/** Breathing room between the fixed header and the step area. */
const GAP_PX = 16;
/** A step top lower than this share of the viewport counts as "too far down". */
const MAX_TOP_RATIO = 0.3;

/** Height of the fixed header in px, from the `--spacing-header` token (rem or px). */
export function headerHeightPx(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--spacing-header");
  const value = parseFloat(raw);
  if (Number.isNaN(value)) return 0;
  if (raw.trim().endsWith("rem")) {
    return value * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
  }
  return value;
}

/**
 * Document Y that puts `areaTop` (viewport-relative) just below the header, or
 * null when the area is already comfortably in view.
 */
export function stepScrollTarget(
  areaTop: number,
  scrollY: number,
  viewportHeight: number,
  headerPx: number,
): number | null {
  const inView = areaTop >= headerPx && areaTop <= viewportHeight * MAX_TOP_RATIO;
  if (inView) return null;
  return Math.max(0, Math.round(areaTop + scrollY - headerPx - GAP_PX));
}

/**
 * After a step mounts: move focus to its heading without letting the browser
 * scroll, then place the step area under the header. Lenis' momentum is
 * cancelled (`immediate` + `force`) so it cannot carry on to its old target.
 */
export function focusAndRevealStep(heading: HTMLElement | null, area: HTMLElement | null): void {
  heading?.focus({ preventScroll: true });
  if (!area) return;
  const target = stepScrollTarget(
    area.getBoundingClientRect().top,
    window.scrollY,
    window.innerHeight,
    headerHeightPx(),
  );
  const scroller = getSmoothScroller();
  // Even when the step is already in view, pin Lenis where we are so leftover momentum stops.
  if (scroller) {
    scroller.scrollTo(target ?? window.scrollY, { offset: 0, immediate: true, force: true });
    return;
  }
  if (target === null) return;
  window.scrollTo({ top: target, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
