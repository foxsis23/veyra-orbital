import { STATION_INCLINATION_DEG, STATION_ORBIT_RADIUS, VEYRA_SPACEPORT } from "./geo";
import { orbitThrough } from "./orbit";

export type EarthPreset = "hero" | "explorer";

type Vec3 = readonly [number, number, number];

export interface StationConfig {
  /** Orbit radius in Earth radii. */
  orbitRadius: number;
  /** Visual scale of the station mesh (stylised: a real station would be sub-pixel). */
  scale: number;
  /** Seconds per orbit. */
  periodSeconds: number;
  /** Orbit phase at t = 0, radians. */
  phase: number;
  /** Right ascension of the ascending node, radians (rotates the orbit about the polar axis). */
  ascendingNode: number;
  /**
   * "space": the orbit is fixed while the globe spins under it (the hero).
   * "globe": the orbit turns with the globe, so its ground track stays put on
   * the surface (the explorer, which draws that track).
   */
  frame: "space" | "globe";
}

export interface PresetConfig {
  /** Vertical field of view, degrees. */
  fov: number;
  /** Direction towards the sun in world space (normalised at use). */
  sunDirection: Vec3;
  /** Orientation of the Earth system (globe + orbit) as XYZ Euler radians. */
  systemRotation: Vec3;
  /** Initial spin of the globe about its axis, radians. */
  initialSpin: number;
  /** Globe spin, radians per second. */
  spinSpeed: number;
  /** Extra cloud drift relative to the globe, texture widths per second. */
  cloudDrift: number;
  /** Camera drift amplitude, radians (yaw / pitch sway). */
  drift: number;
  /** Atmosphere glow strength. */
  atmosphere: number;
  station: StationConfig;
}

export const STATION_INCLINATION_RAD = (STATION_INCLINATION_DEG * Math.PI) / 180;

/** Globe spin (radians about the polar axis) that turns longitude `lonDeg` to face +Z. */
export function spinToFace(lonDeg: number): number {
  return -Math.PI / 2 - (lonDeg * Math.PI) / 180;
}

/** The explorer's orbit: 51.6°, laid through Veyra Spaceport on a northbound pass. */
export const EXPLORER_ORBIT = orbitThrough(
  VEYRA_SPACEPORT.lat,
  VEYRA_SPACEPORT.lon,
  STATION_INCLINATION_RAD,
);

/*
 * Hero: the camera sits ~2900 km up, looking over the horizon, so the limb arcs
 * across the lower third. The sun is behind the limb, giving a thin sunrise
 * crescent; the near side is night with city lights. The station skims the limb.
 */
const HERO: PresetConfig = {
  fov: 38,
  sunDirection: [0.32, 0.731, -0.602],
  systemRotation: [0.367, 0, 0],
  initialSpin: -1.745,
  spinSpeed: 0.004,
  cloudDrift: 0.0006,
  drift: 0.006,
  atmosphere: 0.55,
  station: {
    orbitRadius: STATION_ORBIT_RADIUS,
    scale: 0.015,
    // Node and phase put a ~15 s pass just above the limb at the start, repeating every 200 s.
    periodSeconds: 200,
    phase: 1.3,
    ascendingNode: 3.1,
    frame: "space",
  },
};

/*
 * Explorer: the whole globe centred on the Americas, so the spaceport, the
 * track's climb out over the Atlantic and the Pacific splashdown all face the
 * viewer. Sun from the upper left; the terminator and the lights of the
 * eastern seaboard, Europe and West Africa sit on the right.
 */
const EXPLORER: PresetConfig = {
  fov: 30,
  sunDirection: [-0.84, 0.3, 0.45],
  systemRotation: [0.3, 0, 0.1],
  initialSpin: spinToFace(-88),
  spinSpeed: 0.02,
  cloudDrift: 0.0008,
  drift: 0,
  atmosphere: 0.4,
  station: {
    orbitRadius: STATION_ORBIT_RADIUS + 0.04,
    // Large enough to find and tap on a phone: the explorer's station is a character, not to scale.
    scale: 0.045,
    periodSeconds: 90,
    // Over the Gulf of Mexico, about to fly over the spaceport.
    phase: EXPLORER_ORBIT.angle - 0.45,
    ascendingNode: EXPLORER_ORBIT.plane.ascendingNode,
    frame: "globe",
  },
};

export const PRESETS: Readonly<Record<EarthPreset, PresetConfig>> = {
  hero: HERO,
  explorer: EXPLORER,
};

/** Hero camera: height above the centre (Earth radii) and upward tilt of the view axis. */
export const HERO_CAMERA_DISTANCE = 1.45;

/**
 * Pitch (radians above the Earth-centre direction) so the limb apex sits at
 * `limbScreenY` in NDC (-1 bottom, 1 top) for the given vertical fov.
 */
export function heroPitch(fovDeg: number, limbScreenY: number): number {
  const limbAngle = Math.asin(1 / HERO_CAMERA_DISTANCE);
  const halfFov = (fovDeg * Math.PI) / 360;
  const offset = Math.atan(-limbScreenY * Math.tan(halfFov));
  return limbAngle + offset;
}

/** Explorer fit radius: globe plus atmosphere plus breathing room. */
export const EXPLORER_FIT_RADIUS = 1.32;

/**
 * Explorer camera distance so a sphere of `fitRadius` fits inside the
 * narrower of the two view axes (CSS `contain`, matching the square poster).
 */
export function explorerDistance(fovDeg: number, aspect: number, fitRadius: number): number {
  const halfV = (fovDeg * Math.PI) / 360;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return fitRadius / Math.sin(Math.min(halfV, halfH));
}
