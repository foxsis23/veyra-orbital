import { describe, expect, it } from "vitest";
import { latLonToVector3 } from "../geo";
import {
  applyEulerXYZ,
  cameraPosition,
  hiddenBehindSphere,
  orbitThrough,
  groundTrack,
  nearestAngle,
  orbitPoint,
  projectToView,
  smoothDamp,
  surfacePoint,
  vectorToLatLon,
  viewAngles,
  type Vec3,
} from "../orbit";

const DEG = Math.PI / 180;

function length([x, y, z]: Vec3): number {
  return Math.hypot(x, y, z);
}

function expectVec(actual: Vec3, expected: Vec3, digits = 6) {
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? Number.NaN, digits));
}

describe("surfacePoint", () => {
  it("matches latLonToVector3 with no spin", () => {
    expectVec(surfacePoint(12, -40, 0, 1), latLonToVector3(12, -40, 1));
  });

  it("spins the globe about the polar axis like three's rotation.y", () => {
    // Rotating lon 0 (+X) by +90° about Y lands on -Z.
    expectVec(surfacePoint(0, 0, Math.PI / 2, 1), [0, 0, -1]);
  });
});

describe("orbitPoint", () => {
  it("stays on the orbit radius", () => {
    const orbit = { ascendingNode: 1.2, inclination: 51.6 * DEG };
    [0, 1, 2.5, 4].forEach((angle) => {
      expect(length(orbitPoint(orbit, angle, 1.1))).toBeCloseTo(1.1, 9);
    });
  });

  it("never climbs above the inclination in latitude", () => {
    const orbit = { ascendingNode: 0.4, inclination: 51.6 * DEG };
    const maxLat = Math.max(
      ...groundTrack(orbit, 1, 360).map(([, y]) => Math.asin(Math.min(1, y)) / DEG),
    );
    expect(maxLat).toBeCloseTo(51.6, 1);
  });
});

describe("groundTrack", () => {
  it("returns a closed loop of points on the given radius", () => {
    const track = groundTrack({ ascendingNode: 0, inclination: 0.9 }, 1.01, 64);
    expect(track).toHaveLength(65);
    expectVec(track[0]!, track[64]!);
    track.forEach((point) => expect(length(point)).toBeCloseTo(1.01, 9));
  });
});

describe("viewAngles / cameraPosition", () => {
  it("round-trips a direction through spherical angles", () => {
    const direction: Vec3 = [0.3, 0.5, -0.81];
    const unit = length(direction);
    const position = cameraPosition(viewAngles(direction), 4);
    expectVec(position, [(0.3 / unit) * 4, (0.5 / unit) * 4, (-0.81 / unit) * 4]);
  });

  it("puts azimuth 0 / polar 90° on +Z (three's Spherical convention)", () => {
    expectVec(cameraPosition({ azimuth: 0, polar: Math.PI / 2 }, 2), [0, 0, 2]);
  });
});

describe("nearestAngle", () => {
  it("takes the short way round", () => {
    expect(nearestAngle(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(-0.1, 9);
    expect(nearestAngle(3, -3)).toBeCloseTo(2 * Math.PI - 3, 9);
  });
});

describe("projectToView", () => {
  const camera = { angles: { azimuth: 0, polar: Math.PI / 2 }, distance: 5, fov: 30 };

  it("puts the globe centre in the middle of the frame", () => {
    const { x, y } = projectToView([0, 0, 0], camera);
    expect(x).toBeCloseTo(0.5, 9);
    expect(y).toBeCloseTo(0.5, 9);
  });

  it("maps up and right to the top right", () => {
    const { x, y } = projectToView([0.5, 0.5, 0], camera);
    expect(x).toBeGreaterThan(0.5);
    expect(y).toBeLessThan(0.5);
  });

  it("flags points on the far side as hidden", () => {
    expect(projectToView([0, 0, 1], camera).facing).toBeGreaterThan(0.9);
    expect(projectToView([0, 0, -1], camera).facing).toBeLessThan(0);
  });
});

describe("vectorToLatLon", () => {
  it("inverts latLonToVector3", () => {
    [
      [28.4, -80.6],
      [-33, 151],
      [51.6, 2],
    ].forEach(([lat, lon]) => {
      const result = vectorToLatLon(latLonToVector3(lat!, lon!, 1.3));
      expect(result.lat).toBeCloseTo(lat!, 9);
      expect(result.lon).toBeCloseTo(lon!, 9);
    });
  });
});

describe("orbitThrough", () => {
  const inclination = 51.6 * DEG;
  const site = { lat: 27.9, lon: -80.4 };

  it("returns an orbit plane that passes over the site at the given angle", () => {
    const { plane, angle } = orbitThrough(site.lat, site.lon, inclination);
    expect(plane.inclination).toBe(inclination);
    expectVec(orbitPoint(plane, angle, 1), latLonToVector3(site.lat, site.lon, 1));
  });

  it("passes over the site heading north (a launch from the coast towards the northeast)", () => {
    const { plane, angle } = orbitThrough(site.lat, site.lon, inclination);
    const ahead = vectorToLatLon(orbitPoint(plane, angle + 0.05, 1));
    expect(ahead.lat).toBeGreaterThan(site.lat);
    expect(ahead.lon).toBeGreaterThan(site.lon);
  });

  it("rejects sites beyond the inclination", () => {
    expect(() => orbitThrough(60, 10, inclination)).toThrow(RangeError);
  });
});

describe("applyEulerXYZ", () => {
  it("applies Z, then Y, then X like three's Euler 'XYZ' order", () => {
    // Z by 90° takes +X to +Y; X by 90° then takes +Y to +Z.
    expectVec(applyEulerXYZ([1, 0, 0], [Math.PI / 2, 0, Math.PI / 2]), [0, 0, 1]);
  });

  it("is the identity for a zero rotation", () => {
    expectVec(applyEulerXYZ([0.2, -0.4, 0.9], [0, 0, 0]), [0.2, -0.4, 0.9]);
  });
});

describe("hiddenBehindSphere", () => {
  const eye: Vec3 = [0, 0, 5];

  it("sees a point in front of the globe", () => {
    expect(hiddenBehindSphere([0, 0, 1.1], eye, 1)).toBe(false);
  });

  it("hides a point behind the globe", () => {
    expect(hiddenBehindSphere([0, 0, -1.1], eye, 1)).toBe(true);
  });

  it("sees a point beside the globe even when it is further away than the globe", () => {
    expect(hiddenBehindSphere([1.1, 0, -0.2], eye, 1)).toBe(false);
  });
});

describe("smoothDamp", () => {
  function settle(target: number, smoothTime: number, seconds: number) {
    let state = { value: 0, velocity: 0 };
    const trace: number[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) {
      state = smoothDamp(state.value, target, state.velocity, smoothTime, 1 / 60);
      trace.push(state.value);
    }
    return trace;
  }

  it("arrives within a few smooth times without overshooting", () => {
    const trace = settle(1, 0.5, 3);
    expect(trace.at(-1)).toBeCloseTo(1, 3);
    trace.forEach((value) => expect(value).toBeLessThanOrEqual(1 + 1e-9));
  });

  it("eases in: the first step is smaller than a plain exponential approach would take", () => {
    const [first] = settle(1, 0.5, 1 / 60);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(1 - Math.exp(-(2 / 0.5) / 60));
  });
});
