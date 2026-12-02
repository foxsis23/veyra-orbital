/*
 * The pinned journey's scroll timeline. This module is only ever imported
 * dynamically (see JourneyPinned), so GSAP and ScrollTrigger stay out of the
 * initial chunk; it shares the GSAP chunk with useLenis.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getSmoothScroller } from "../../../lib/motion";

gsap.registerPlugin(ScrollTrigger);

/*
 * Timeline units: chapter k is fully on screen from time k to k + HOLD; the
 * crossfade into it takes the MOVE before. Total = (chapters - 1) + HOLD, and
 * the whole timeline is scrubbed over three viewport heights of scroll.
 */
const HOLD = 0.3;
const MOVE = 1 - HOLD;
const SCROLL_LENGTH = "+=300%";
/** Seconds the visuals take to catch up with the scrollbar: soft, not laggy. */
const SCRUB = 1;
/** Parallax drift per unit of layer depth, in % of the layer's height (stays inside its 6% bleed). */
const DRIFT = 4;

/** Colour-temperature wash per chapter (soft-light): warm launch, cool orbit, gold station, amber dawn. */
const WASH = [
  { warm: 0.32, cool: 0 },
  { warm: 0, cool: 0.3 },
  { warm: 0.16, cool: 0.06 },
  { warm: 0.4, cool: 0 },
] as const;

export interface JourneyTimelineOptions {
  /** Called when the chapter in view changes (index into CHAPTERS). */
  onChapterChange: (index: number) => void;
}

export interface JourneyTimelineHandle {
  /** Kills the ScrollTrigger, removes the pin spacer and clears every inline style. */
  revert: () => void;
  /** Scrolls to where chapter `index` rests on screen. */
  scrollToChapter: (index: number) => void;
}

/** When chapter `index` starts its crossfade in (chapter 0 is there from the start). */
function arrivalStart(index: number): number {
  return index - 1 + HOLD;
}

/** Timeline time at which chapter `index` sits still in the middle of its hold. */
export function chapterRestTime(index: number): number {
  return index === 0 ? 0 : index + HOLD / 2;
}

/** The chapter that owns the screen at `time`: switches halfway through each crossfade. */
export function activeChapterAt(time: number, count: number): number {
  let active = 0;
  for (let k = 1; k < count; k += 1) {
    if (time >= arrivalStart(k) + MOVE / 2) active = k;
  }
  return active;
}

function select(stage: HTMLElement, selector: string): HTMLElement[] {
  return [...stage.querySelectorAll<HTMLElement>(selector)];
}

function addCrossfade(tl: gsap.core.Timeline, stage: HTMLElement, k: number, count: number): void {
  const at = arrivalStart(k);
  const [artOut, artIn] = select(stage, "[data-journey-art]").slice(k - 1, k + 1);
  const [textOut, textIn] = select(stage, "[data-journey-text]").slice(k - 1, k + 1);
  if (!artOut || !artIn || !textOut || !textIn) return;

  // Copy: the outgoing chapter lifts away, then the next rises in.
  tl.fromTo(
    textOut,
    { opacity: 1, y: 0 },
    { opacity: 0, y: -40, duration: MOVE * 0.45, ease: "power2.in", immediateRender: false },
    at,
  );
  tl.fromTo(
    textIn,
    { opacity: 0, y: 48 },
    { opacity: 1, y: 0, duration: MOVE * 0.55, ease: "power3.out" },
    at + MOVE * 0.45,
  );

  // Visuals: a slow push forward through the old scene into the new one. The
  // incoming scene (later in the DOM, so on top) starts a beat late and the
  // outgoing one clears early, so the two never sit in a long double exposure.
  tl.fromTo(
    artOut,
    { opacity: 1, scale: 1 },
    { opacity: 0, scale: 1.06, duration: MOVE * 0.7, ease: "power1.in", immediateRender: false },
    at + MOVE * 0.1,
  );
  tl.fromTo(
    artIn,
    { opacity: 0, scale: 1.14 },
    { opacity: 1, scale: 1, duration: MOVE * 0.8, ease: "power2.out" },
    at + MOVE * 0.2,
  );

  tl.to(
    select(stage, "[data-journey-numerals]"),
    { yPercent: (-100 * k) / count, duration: MOVE * 0.5, ease: "power3.inOut" },
    // Rolls while the copy is between chapters.
    at + MOVE * 0.22,
  );
  tl.to(
    select(stage, "[data-journey-wash='warm']"),
    { opacity: WASH[k]?.warm ?? 0, duration: MOVE },
    at,
  );
  tl.to(
    select(stage, "[data-journey-wash='cool']"),
    { opacity: WASH[k]?.cool ?? 0, duration: MOVE },
    at,
  );
}

/** Each art layer drifts by its depth for as long as its chapter is visible at all. */
function addParallax(tl: gsap.core.Timeline, stage: HTMLElement, total: number): void {
  select(stage, "[data-journey-art]").forEach((art, k) => {
    const from = Math.max(0, arrivalStart(k));
    const to = Math.min(total, arrivalStart(k + 1) + MOVE);
    for (const layer of select(art, "[data-depth]")) {
      const depth = Number(layer.dataset.depth ?? 0);
      tl.fromTo(
        layer,
        { yPercent: DRIFT * depth },
        { yPercent: -DRIFT * depth, duration: to - from },
        from,
      );
    }
    // The orbit path draws itself as its chapter arrives.
    for (const path of select(art, "[data-draw]")) {
      tl.fromTo(
        path,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: MOVE + HOLD, ease: "power2.inOut" },
        from,
      );
    }
  });
}

/**
 * Pins `stage` for three viewport heights and scrubs the chapters through it.
 * Expects the markup from JourneyPinned (`data-journey-*` hooks).
 */
export function createJourneyTimeline(
  stage: HTMLElement,
  { onChapterChange }: JourneyTimelineOptions,
): JourneyTimelineHandle {
  const count = select(stage, "[data-journey-art]").length;
  const total = count - 1 + HOLD;
  let trigger: ScrollTrigger | undefined;
  let current = 0;

  const ctx = gsap.context(() => {
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: stage,
        start: "top top",
        end: SCROLL_LENGTH,
        pin: true,
        scrub: SCRUB,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const next = activeChapterAt(self.progress * total, count);
          if (next === current) return;
          current = next;
          onChapterChange(next);
        },
      },
    });

    tl.set(select(stage, "[data-journey-wash='warm']"), { opacity: WASH[0].warm }, 0);
    tl.set(select(stage, "[data-journey-wash='cool']"), { opacity: WASH[0].cool }, 0);
    for (let k = 1; k < count; k += 1) addCrossfade(tl, stage, k, count);
    addParallax(tl, stage, total);
    // Progress rail: reaches each tick exactly as its chapter settles.
    tl.fromTo(
      select(stage, "[data-journey-rail-fill]"),
      { scaleY: 0 },
      { scaleY: 1, duration: count - 1, transformOrigin: "50% 0%" },
      0,
    );
    // Pad to the full length so the last chapter gets its hold.
    tl.set({}, {}, total);

    trigger = tl.scrollTrigger;
  }, stage);

  // The timeline arrives after first paint (dynamic import), and web fonts may
  // still swap and reflow the page: re-measure pin start/end now and once fonts settle.
  let reverted = false;
  ScrollTrigger.refresh();
  document.fonts?.ready
    .then(() => {
      if (!reverted) ScrollTrigger.refresh();
    })
    // fonts.ready does not reject in practice; a failed font simply keeps the fallback metrics.
    .catch(() => undefined);

  return {
    revert: () => {
      reverted = true;
      ctx.revert();
    },
    scrollToChapter: (index) => {
      if (!trigger) return;
      const y = trigger.start + (trigger.end - trigger.start) * (chapterRestTime(index) / total);
      const scroller = getSmoothScroller();
      if (scroller) scroller.scrollTo(y, { offset: 0 });
      else window.scrollTo({ top: y, behavior: "smooth" });
    },
  };
}
