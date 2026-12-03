/** The bit of a smooth scroller (Lenis) that in-page navigation needs: an element or a y position. */
export interface AnchorScroller {
  scrollTo(
    target: HTMLElement | number,
    options: { offset: number; immediate?: boolean; force?: boolean },
  ): void;
}

function isPlainPrimaryClick(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/** `#id` to `id`, or null when the escape sequence is malformed (decoding would throw). */
function decodeHashId(hash: string): string | null {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
}

/** The element a same-page `#id` link points at, or null for anything else. */
function inPageTarget(event: MouseEvent): { hash: string; target: HTMLElement } | null {
  if (!(event.target instanceof Element)) return null;
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link || (link.target && link.target !== "_self")) return null;
  const hash = link.getAttribute("href") ?? "";
  if (hash.length < 2) return null;
  const id = decodeHashId(hash);
  const target = id === null ? null : document.getElementById(id);
  return target ? { hash, target } : null;
}

/** Focus the target so keyboard and screen reader users continue from there. */
function focusTarget(target: HTMLElement): void {
  if (!target.hasAttribute("tabindex") && target.tabIndex < 0) {
    target.setAttribute("tabindex", "-1");
  }
  target.focus({ preventScroll: true });
}

function pixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Native scroll-padding-top (the fixed header) plus the target's own
 * scroll-margin-top, so smooth and native scrolling land alike. A full-bleed
 * target (the pinned journey) cancels the header padding with a negative margin.
 */
function scrollOffset(target: HTMLElement): number {
  const padding = pixels(getComputedStyle(document.documentElement).scrollPaddingTop);
  const margin = pixels(getComputedStyle(target).scrollMarginTop);
  return -(padding + margin) || 0;
}

/**
 * Delegated handler for same-page `#id` links. With a smooth scroller active it
 * takes over the click (glide, push the hash, focus the target); without one
 * (reduced motion, Lenis not loaded yet) the browser jumps natively and only
 * focus is moved. Modified, non-primary and already-handled clicks are left alone.
 * Returns the uninstaller.
 */
export function installAnchorNavigation(getScroller: () => AnchorScroller | null): () => void {
  const onClick = (event: MouseEvent) => {
    if (!isPlainPrimaryClick(event)) return;
    const match = inPageTarget(event);
    if (!match) return;

    const scroller = getScroller();
    if (scroller) {
      event.preventDefault();
      scroller.scrollTo(match.target, { offset: scrollOffset(match.target) });
      if (location.hash !== match.hash) history.pushState(null, "", match.hash);
    }
    focusTarget(match.target);
  };

  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
