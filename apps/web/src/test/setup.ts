import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { afterEach, vi } from "vitest";

// Motion drives JS animations from requestAnimationFrame. Under CPU load (or a
// throttled/asleep machine) frames stall, so exit transitions (AnimatePresence
// mode="wait") never finish inside Testing Library's 1 s findBy window. Tests assert
// end states, not tweens: settle every animation instantly.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no matchMedia; default to "no preference". Tests override per case.
if (typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// jsdom has no IntersectionObserver (all target browsers do). Inert stub.
if (typeof window.IntersectionObserver !== "function") {
  class IntersectionObserverStub {
    readonly root = null;
    readonly rootMargin = "0px";
    readonly thresholds: readonly number[] = [];
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  // defineProperty (not vi.stubGlobal) so tests calling vi.unstubAllGlobals keep it.
  Object.defineProperty(window, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: IntersectionObserverStub,
  });
}

afterEach(() => {
  cleanup();
});
