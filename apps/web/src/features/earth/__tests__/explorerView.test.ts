import { describe, expect, it } from "vitest";
import {
  GROUND_TRACK_ALTITUDE,
  posterGroundTrack,
  projectToPoster,
  stationWorld,
  surfaceWorld,
} from "../explorerView";
import { VEYRA_SPACEPORT } from "../geo";
import { PRESETS } from "../presets";

const distance = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe("explorer geometry", () => {
  it("lays the ground track through Veyra Spaceport", () => {
    const pad = surfaceWorld(VEYRA_SPACEPORT.lat, VEYRA_SPACEPORT.lon, 0, GROUND_TRACK_ALTITUDE);
    const nearest = Math.min(...posterGroundTrack(1440).map((point) => distance(point, pad)));
    expect(nearest).toBeLessThan(0.005);
  });

  it("keeps the station on its orbit as the clock and the globe turn", () => {
    [0, 12, 47].forEach((seconds) =>
      expect(Math.hypot(...stationWorld(seconds, seconds * 0.02))).toBeCloseTo(
        PRESETS.explorer.station.orbitRadius,
        9,
      ),
    );
  });

  it("shows the spaceport and the station on the poster's visible face", () => {
    const pad = projectToPoster(surfaceWorld(VEYRA_SPACEPORT.lat, VEYRA_SPACEPORT.lon, 0));
    expect(pad.facing).toBeGreaterThan(0.5);
    const station = projectToPoster(stationWorld(0, 0));
    expect(station.facing).toBeGreaterThan(0.3);
    [pad, station].forEach(({ x, y }) => {
      expect(x).toBeGreaterThan(0.15);
      expect(x).toBeLessThan(0.85);
      expect(y).toBeGreaterThan(0.15);
      expect(y).toBeLessThan(0.85);
    });
  });
});
