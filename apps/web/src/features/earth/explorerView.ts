/*
 * Where things are in the Orbit Explorer, without three: shared by the live
 * scene (camera focus) and the poster fallback (HTML markers over the still).
 * Everything here is in the explorer's world frame: the globe and the orbit
 * spin together by `initialSpin + spin`, inside the tilted `systemRotation`.
 */
import { EARTH_RADIUS } from "./geo";
import {
  applyEulerXYZ,
  groundTrack,
  orbitPoint,
  projectToView,
  rotateY,
  surfacePoint,
  type Vec3,
  type ViewProjection,
} from "./orbit";
import { EXPLORER_FIT_RADIUS, explorerDistance, PRESETS, STATION_INCLINATION_RAD } from "./presets";

const EXPLORER = PRESETS.explorer;
const STATION = EXPLORER.station;

/** The ground track is drawn just above the cloud deck. */
export const GROUND_TRACK_ALTITUDE = EARTH_RADIUS * 1.012;

export const EXPLORER_PLANE = {
  ascendingNode: STATION.ascendingNode,
  inclination: STATION_INCLINATION_RAD,
} as const;

function toWorld(point: Vec3, spin: number): Vec3 {
  return applyEulerXYZ(rotateY(point, EXPLORER.initialSpin + spin), EXPLORER.systemRotation);
}

/** A point on the surface, in world space, after the globe has spun by `spin`. */
export function surfaceWorld(lat: number, lon: number, spin: number, radius = EARTH_RADIUS): Vec3 {
  return applyEulerXYZ(
    surfacePoint(lat, lon, EXPLORER.initialSpin + spin, radius),
    EXPLORER.systemRotation,
  );
}

/** Orbit angle of the station `seconds` into the scene clock. */
export function stationAngle(seconds: number): number {
  return STATION.phase + (seconds / STATION.periodSeconds) * Math.PI * 2;
}

/** The station, in world space, at scene time `seconds` with the globe spun by `spin`. */
export function stationWorld(seconds: number, spin: number): Vec3 {
  return toWorld(orbitPoint(EXPLORER_PLANE, stationAngle(seconds), STATION.orbitRadius), spin);
}

/** The ground track in the globe's own frame (as drawn inside the spinning group). */
export function explorerGroundTrack(segments: number): Vec3[] {
  return groundTrack(EXPLORER_PLANE, GROUND_TRACK_ALTITUDE, segments);
}

/** The ground track in world space with the globe unspun: the poster's frame. */
export function posterGroundTrack(segments: number): Vec3[] {
  return explorerGroundTrack(segments).map((point) => toWorld(point, 0));
}

/**
 * Where a world point lands on the square explorer poster (rendered from the
 * scene at t = 0, camera on +Z): 0-1 across and down, plus how squarely it faces.
 */
export function projectToPoster(point: Vec3): ViewProjection {
  return projectToView(point, {
    angles: { azimuth: 0, polar: Math.PI / 2 },
    distance: explorerDistance(EXPLORER.fov, 1, EXPLORER_FIT_RADIUS),
    fov: EXPLORER.fov,
  });
}
