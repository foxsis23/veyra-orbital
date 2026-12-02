import { STATION_INCLINATION_DEG, STATION_ORBIT_RADIUS } from "./geo";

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
  },
};

/* Explorer: the whole globe centred, sun from the upper right, terminator visible on the left. */
const EXPLORER: PresetConfig = {
  fov: 30,
  sunDirection: [0.82, 0.22, 0.52],
  systemRotation: [0.18, 0, 0.12],
  initialSpin: -0.9,
  spinSpeed: 0.02,
  cloudDrift: 0.0008,
  drift: 0,
  atmosphere: 0.4,
  station: {
    orbitRadius: STATION_ORBIT_RADIUS + 0.04,
    scale: 0.022,
    periodSeconds: 60,
    phase: 0.4,
    ascendingNode: 0.3,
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

/**
 * Explorer camera distance so a sphere of `fitRadius` fits inside the
 * narrower of the two view axes (CSS `contain`, matching the square poster).
 */
export function explorerDistance(fovDeg: number, aspect: number, fitRadius: number): number {
  const halfV = (fovDeg * Math.PI) / 360;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return fitRadius / Math.sin(Math.min(halfV, halfH));
}
