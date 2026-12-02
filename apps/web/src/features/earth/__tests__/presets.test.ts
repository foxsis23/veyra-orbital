import { describe, expect, it } from "vitest";
import { explorerDistance, HERO_CAMERA_DISTANCE, heroPitch } from "../presets";

const DEG = Math.PI / 180;

describe("heroPitch", () => {
  it("centres the limb when asked for NDC 0", () => {
    expect(heroPitch(38, 0)).toBeCloseTo(Math.asin(1 / HERO_CAMERA_DISTANCE), 9);
  });

  it("tilts further up to push the limb below the centre", () => {
    const pitch = heroPitch(38, -0.3);
    const limbAngle = Math.asin(1 / HERO_CAMERA_DISTANCE);
    // The limb sits (pitch - limbAngle) below the view axis: NDC y = -tan(that) / tan(fov/2).
    expect(-Math.tan(pitch - limbAngle) / Math.tan(19 * DEG)).toBeCloseTo(-0.3, 9);
  });
});

describe("explorerDistance", () => {
  it("fits the sphere to the vertical fov in landscape", () => {
    expect(explorerDistance(30, 16 / 9, 1.3)).toBeCloseTo(1.3 / Math.sin(15 * DEG), 9);
  });

  it("backs off in portrait so the sphere fits the narrower width", () => {
    const portrait = explorerDistance(30, 375 / 812, 1.3);
    const halfH = Math.atan(Math.tan(15 * DEG) * (375 / 812));
    expect(portrait).toBeCloseTo(1.3 / Math.sin(halfH), 9);
    expect(portrait).toBeGreaterThan(explorerDistance(30, 16 / 9, 1.3));
  });
});
