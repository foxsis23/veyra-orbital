import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SunriseReadout } from "../OrbitExplorer/SunriseReadout";

type ObserverCallback = (entries: Array<Pick<IntersectionObserverEntry, "isIntersecting">>) => void;
let observerCallbacks: ObserverCallback[] = [];

class ObserverStub {
  constructor(callback: ObserverCallback) {
    observerCallbacks.push(callback);
  }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

function setInView(isIntersecting: boolean) {
  act(() => observerCallbacks.forEach((callback) => callback([{ isIntersecting }])));
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function timerText() {
  return screen.getByRole("timer").textContent;
}

function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  observerCallbacks = [];
  vi.useFakeTimers();
  vi.stubGlobal("IntersectionObserver", ObserverStub);
});

afterEach(() => {
  setHidden(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("SunriseReadout", () => {
  it("ticks once a second while on screen", () => {
    render(<SunriseReadout />);
    setInView(true);
    const first = timerText();
    tick(2000);
    expect(timerText()).not.toBe(first);
  });

  it("stops ticking when scrolled out of view, and resumes on return", () => {
    render(<SunriseReadout />);
    setInView(false);
    const frozen = timerText();
    tick(5000);
    expect(timerText()).toBe(frozen);

    setInView(true);
    expect(timerText()).not.toBe(frozen);
  });

  it("stops ticking while the tab is hidden", () => {
    render(<SunriseReadout />);
    setInView(true);
    setHidden(true);
    const frozen = timerText();
    tick(5000);
    expect(timerText()).toBe(frozen);

    setHidden(false);
    expect(timerText()).not.toBe(frozen);
  });
});
