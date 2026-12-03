import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const scroller = vi.hoisted(() => ({
  current: null as null | { scrollTo: ReturnType<typeof vi.fn> },
}));
vi.mock("../../../lib/motion", () => ({
  getSmoothScroller: () => scroller.current,
  prefersReducedMotion: () => reduced.value,
}));
const reduced = vi.hoisted(() => ({ value: false }));

import { focusAndRevealStep, stepScrollTarget } from "../revealStep";

describe("stepScrollTarget", () => {
  it("skips when the step top is below the header and in the upper 30%", () => {
    expect(stepScrollTarget(200, 500, 900, 72)).toBeNull();
  });
  it("scrolls when the step is above the header", () => {
    expect(stepScrollTarget(-740, 1200, 900, 72)).toBe(1200 - 740 - 72 - 16);
  });
  it("scrolls when the step is below 30% of the viewport", () => {
    expect(stepScrollTarget(600, 100, 900, 72)).toBe(612);
  });
  it("never targets above the page top", () => {
    expect(stepScrollTarget(-5, 0, 900, 72)).toBe(0);
  });
});

function fakeArea(top: number): HTMLElement {
  const el = document.createElement("div");
  el.getBoundingClientRect = () => ({ top }) as DOMRect;
  return el;
}

describe("focusAndRevealStep", () => {
  beforeEach(() => {
    scroller.current = null;
    reduced.value = false;
    document.documentElement.style.setProperty("--spacing-header", "72px");
    vi.stubGlobal("scrollTo", vi.fn());
    Object.defineProperty(window, "scrollY", { value: 1200, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("focuses with preventScroll", () => {
    const heading = document.createElement("h2");
    const focus = vi.spyOn(heading, "focus");
    focusAndRevealStep(heading, fakeArea(-740));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("uses Lenis immediate+force when active", () => {
    scroller.current = { scrollTo: vi.fn() };
    focusAndRevealStep(null, fakeArea(-740));
    expect(scroller.current.scrollTo).toHaveBeenCalledWith(372, {
      offset: 0,
      immediate: true,
      force: true,
    });
  });

  it("still cancels Lenis momentum when already in view", () => {
    scroller.current = { scrollTo: vi.fn() };
    focusAndRevealStep(null, fakeArea(200));
    expect(scroller.current.scrollTo).toHaveBeenCalledWith(
      1200,
      expect.objectContaining({ immediate: true, force: true }),
    );
  });

  it("falls back to window.scrollTo, smooth unless reduced motion", () => {
    focusAndRevealStep(null, fakeArea(-740));
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 372, behavior: "smooth" });
    reduced.value = true;
    focusAndRevealStep(null, fakeArea(-740));
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 372, behavior: "auto" });
  });

  it("does not scroll natively when in view", () => {
    focusAndRevealStep(null, fakeArea(200));
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
