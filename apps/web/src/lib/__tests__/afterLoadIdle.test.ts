import { afterEach, describe, expect, it, vi } from "vitest";
import { whenIdleAfterLoad } from "../afterLoadIdle";

function setReadyState(state: DocumentReadyState) {
  Object.defineProperty(document, "readyState", { configurable: true, get: () => state });
}

afterEach(() => {
  setReadyState("complete");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("whenIdleAfterLoad", () => {
  it("waits for the load event, then for an idle period", () => {
    const idle: Array<() => void> = [];
    vi.stubGlobal("requestIdleCallback", (cb: () => void) => idle.push(cb));
    setReadyState("loading");
    const callback = vi.fn();
    whenIdleAfterLoad(callback);

    expect(idle).toHaveLength(0);
    window.dispatchEvent(new Event("load"));
    expect(callback).not.toHaveBeenCalled();
    idle.forEach((run) => run());
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("falls back to a macrotask where requestIdleCallback is missing", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
    const callback = vi.fn();
    whenIdleAfterLoad(callback);
    expect(callback).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("never runs once cancelled", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
    const callback = vi.fn();
    whenIdleAfterLoad(callback)();
    vi.runAllTimers();
    expect(callback).not.toHaveBeenCalled();
  });
});
