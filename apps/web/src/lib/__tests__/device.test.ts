import { afterEach, describe, expect, it, vi } from "vitest";
import { canRender3D } from "../device";

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function stubWebGL2(available: boolean) {
  vi.stubGlobal("WebGL2RenderingContext", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => (available ? { getExtension: () => null } : null) as unknown as RenderingContext,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("canRender3D", () => {
  it("is true on a capable device", () => {
    stubReducedMotion(false);
    stubWebGL2(true);
    vi.spyOn(navigator, "hardwareConcurrency", "get").mockReturnValue(8);
    expect(canRender3D()).toBe(true);
  });

  it("is false under reduced motion", () => {
    stubReducedMotion(true);
    stubWebGL2(true);
    vi.spyOn(navigator, "hardwareConcurrency", "get").mockReturnValue(8);
    expect(canRender3D()).toBe(false);
  });

  it("is false on low core counts", () => {
    stubReducedMotion(false);
    stubWebGL2(true);
    vi.spyOn(navigator, "hardwareConcurrency", "get").mockReturnValue(2);
    expect(canRender3D()).toBe(false);
  });

  it("is false when Save-Data is on", () => {
    stubReducedMotion(false);
    stubWebGL2(true);
    vi.stubGlobal("navigator", { hardwareConcurrency: 8, connection: { saveData: true } });
    expect(canRender3D()).toBe(false);
  });

  it("is false without WebGL2", () => {
    stubReducedMotion(false);
    stubWebGL2(false);
    vi.spyOn(navigator, "hardwareConcurrency", "get").mockReturnValue(8);
    expect(canRender3D()).toBe(false);
  });

  it("is false in an environment with no WebGL2 at all (jsdom)", () => {
    stubReducedMotion(false);
    expect(canRender3D()).toBe(false);
  });
});
