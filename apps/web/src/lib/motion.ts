import { useEffect, useSyncExternalStore } from "react";
import { whenIdleAfterLoad } from "./afterLoadIdle";
import type { AnchorScroller } from "./anchorNavigation";

/* JS mirrors of the motion tokens in src/styles/tokens.css. Keep in sync. */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT_QUART = [0.76, 0, 0.24, 1] as const;

/** Durations in seconds (Motion/GSAP units). */
export const DURATION = {
  reveal: 1.1,
  slow: 1.2,
  base: 0.8,
  quick: 0.6,
} as const;

export const LINE_STAGGER = 0.12;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function getMediaQueryList(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(REDUCED_MOTION_QUERY);
}

/** Non-reactive read, for code outside React (e.g. capability checks). */
export function prefersReducedMotion(): boolean {
  return getMediaQueryList()?.matches ?? false;
}

function subscribe(onChange: () => void): () => void {
  const mql = getMediaQueryList();
  if (!mql) return () => undefined;
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/** Live `prefers-reduced-motion: reduce` flag; updates if the OS setting changes. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}

/** Lenis' default easing curve, expressed with the expo-out family. */
function lenisEasing(t: number): number {
  return Math.min(1, 1.001 - Math.pow(2, -10 * t));
}

/** The running Lenis instance, if any (one per page, owned by useLenis). */
let activeScroller: AnchorScroller | null = null;

/** Phones and tablets: the primary input is a finger, with no hover. */
function isTouchFirst(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: none) and (pointer: coarse)").matches
  );
}

/** Smooth scroller for in-page navigation; null under reduced motion or before Lenis loads. */
export function getSmoothScroller(): AnchorScroller | null {
  return activeScroller;
}

/**
 * Smooth scrolling via Lenis, driven by GSAP's ticker so ScrollTrigger and Lenis
 * share one clock. Pass `false` (e.g. under reduced motion) to keep native scroll.
 * Lenis and GSAP are imported on demand, after load and on idle, so they stay
 * out of the initial chunk and off the critical path. Touch-first devices keep
 * native scroll: Lenis only smooths wheel input, so there it would cost a
 * download and a ScrollTrigger setup for nothing.
 */
export function useLenis(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || isTouchFirst()) return;

    let disposed = false;
    let teardown: (() => void) | undefined;

    const loadLenis = () =>
      Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")])
        .then(([{ default: Lenis }, { gsap }, { ScrollTrigger }]) => {
          if (disposed) return;
          // Registering is idempotent.
          gsap.registerPlugin(ScrollTrigger);

          const lenis = new Lenis({
            duration: DURATION.slow,
            easing: lenisEasing,
            smoothWheel: true,
          });
          activeScroller = lenis;
          const offScroll = lenis.on("scroll", () => ScrollTrigger.update());
          const tick = (time: number) => lenis.raf(time * 1000);
          gsap.ticker.add(tick);
          gsap.ticker.lagSmoothing(0);

          teardown = () => {
            if (activeScroller === lenis) activeScroller = null;
            gsap.ticker.remove(tick);
            // Restore GSAP's default lag smoothing for native-scroll mode.
            gsap.ticker.lagSmoothing(500, 33);
            offScroll();
            lenis.destroy();
          };
        })
        .catch((error: unknown) => {
          // Smooth scroll is an enhancement: fall back to native scroll.
          console.warn("Smooth scroll unavailable, using native scroll.", error);
        });

    const cancelLoad = whenIdleAfterLoad(() => void loadLenis());

    return () => {
      disposed = true;
      cancelLoad();
      teardown?.();
    };
  }, [enabled]);
}
