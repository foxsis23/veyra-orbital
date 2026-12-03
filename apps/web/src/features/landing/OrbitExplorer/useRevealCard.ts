import { type RefObject, useCallback, useEffect, useRef } from "react";
import { getSmoothScroller, prefersReducedMotion } from "../../../lib/motion";

/** Breathing room left under the revealed card, px. */
const REVEAL_MARGIN_PX = 24;

/**
 * On small screens the card sits below the globe and the list. A hotspot
 * picked on the globe itself would open it out of sight, so after such a pick
 * the page scrolls just far enough to bring the card's bottom edge into view.
 * Picks from the list (right above the card) never scroll.
 */
export function useRevealCard(
  card: RefObject<HTMLElement | null>,
  selectedId: string | null,
): () => void {
  const pending = useRef(false);

  useEffect(() => {
    if (!pending.current || selectedId === null) return;
    pending.current = false;
    const frame = requestAnimationFrame(() => {
      const element = card.current;
      if (!element) return;
      const overflow =
        element.getBoundingClientRect().bottom + REVEAL_MARGIN_PX - window.innerHeight;
      if (overflow <= 0) return;
      const top = window.scrollY + overflow;
      const scroller = getSmoothScroller();
      if (scroller) scroller.scrollTo(top, { offset: 0 });
      else window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [card, selectedId]);

  return useCallback(() => {
    pending.current = true;
  }, []);
}
