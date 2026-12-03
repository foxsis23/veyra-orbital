/** Longest wait for an idle period once the page has loaded. */
const IDLE_TIMEOUT_MS = 2000;

/**
 * Runs `callback` once the page has fully loaded and the main thread is idle,
 * so optional heavy work (the WebGL scene) never competes with first paint,
 * hydration or the opening choreography. Returns a cancel function.
 */
export function whenIdleAfterLoad(callback: () => void): () => void {
  let cancelled = false;
  let cancelIdle = () => {};

  const run = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => !cancelled && callback(), {
        timeout: IDLE_TIMEOUT_MS,
      });
      cancelIdle = () => window.cancelIdleCallback(id);
    } else {
      const id = window.setTimeout(() => !cancelled && callback(), 0);
      cancelIdle = () => window.clearTimeout(id);
    }
  };

  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });

  return () => {
    cancelled = true;
    window.removeEventListener("load", run);
    cancelIdle();
  };
}
