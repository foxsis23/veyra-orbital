import { describe, expect, it } from "vitest";
import { KEY_ROTATION_STEP, keyToRotation } from "../OrbitExplorer/orbitKeys";

describe("keyToRotation", () => {
  // Same sense as dragging: the surface follows the arrow.
  it("turns the globe left and right with the horizontal arrows", () => {
    expect(keyToRotation("ArrowLeft")).toEqual({ azimuth: KEY_ROTATION_STEP, polar: 0 });
    expect(keyToRotation("ArrowRight")).toEqual({ azimuth: -KEY_ROTATION_STEP, polar: 0 });
  });

  it("tilts the globe with the vertical arrows", () => {
    expect(keyToRotation("ArrowUp")).toEqual({ azimuth: 0, polar: KEY_ROTATION_STEP });
    expect(keyToRotation("ArrowDown")).toEqual({ azimuth: 0, polar: -KEY_ROTATION_STEP });
  });

  it("ignores every other key", () => {
    ["Enter", " ", "Tab", "a", "Escape", "PageDown"].forEach((key) =>
      expect(keyToRotation(key)).toBeNull(),
    );
  });

  it("steps a calm, noticeable amount", () => {
    expect(KEY_ROTATION_STEP).toBeGreaterThan(Math.PI / 24);
    expect(KEY_ROTATION_STEP).toBeLessThan(Math.PI / 6);
  });
});
