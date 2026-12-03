/*
 * Pure orbital geometry for the Earth scene, in the same frames three uses
 * (no three import, so the HTML fallback and tests can use it from the initial
 * chunk). Angles are radians. The globe spins about +Y; the station orbit is
 * a circle in the local XZ plane, tilted by its inclination about X and turned
 * by its ascending node about Y (see Station.tsx).
 */
import { latLonToVector3 } from "./geo";

export type Vec3 = readonly [number, number, number];

export interface OrbitPlane {
  /** Rotation of the orbit about the polar axis, radians. */
  ascendingNode: number;
  /** Tilt of the orbit to the equator, radians. */
  inclination: number;
}

/** Camera direction in three's `Spherical` convention: azimuth from +Z towards +X, polar from +Y. */
export interface OrbitAngles {
  azimuth: number;
  polar: number;
}

export interface ViewCamera {
  angles: OrbitAngles;
  distance: number;
  /** Vertical field of view, degrees. */
  fov: number;
  /** Width / height. Defaults to square. */
  aspect?: number;
}

export interface ViewProjection {
  /** 0 (left) to 1 (right) across the frame. */
  x: number;
  /** 0 (top) to 1 (bottom) down the frame. */
  y: number;
  /** How squarely the point faces the camera: 1 facing it, 0 on the limb, negative behind. */
  facing: number;
}

const TWO_PI = Math.PI * 2;
const DEG = Math.PI / 180;

/** Same as three's `rotation.y = angle`. */
export function rotateY([x, y, z]: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c + z * s, y, -x * s + z * c];
}

/** Same as three's `rotation.x = angle`. */
export function rotateX([x, y, z]: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x, y * c - z * s, y * s + z * c];
}

/** Same as three's `rotation.z = angle`. */
export function rotateZ([x, y, z]: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - y * s, x * s + y * c, z];
}

/** Same as an Object3D with `rotation={[x, y, z]}` (three's default 'XYZ' Euler order). */
export function applyEulerXYZ(point: Vec3, [x, y, z]: Vec3): Vec3 {
  return rotateX(rotateY(rotateZ(point, z), y), x);
}

/** Inverse of `latLonToVector3`, in degrees. */
export function vectorToLatLon([x, y, z]: Vec3): { lat: number; lon: number } {
  const radius = Math.hypot(x, y, z) || 1;
  return {
    lat: Math.asin(Math.max(-1, Math.min(1, y / radius))) / DEG,
    lon: Math.atan2(-z, x) / DEG,
  };
}

/** A point on the globe after the globe has spun by `spin` about its axis. */
export function surfacePoint(lat: number, lon: number, spin: number, radius: number): Vec3 {
  return rotateY(latLonToVector3(lat, lon, radius), spin);
}

/** Position on a circular orbit at `angle` along it (angle 0 is the local +X). */
export function orbitPoint(plane: OrbitPlane, angle: number, radius: number): Vec3 {
  const local: Vec3 = [radius * Math.cos(angle), 0, -radius * Math.sin(angle)];
  return rotateY(rotateX(local, plane.inclination), plane.ascendingNode);
}

/** The orbit traced on a sphere of `radius`: a closed loop of `segments + 1` points. */
export function groundTrack(plane: OrbitPlane, radius: number, segments: number): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, index) =>
    orbitPoint(plane, (index / segments) * TWO_PI, radius),
  );
}

/**
 * The orbit of the given inclination whose northbound pass flies over a site
 * (lat/lon in degrees, frame of `latLonToVector3`), and the angle along it at
 * which it does. Sites further from the equator than the inclination are never
 * overflown, so they throw.
 */
export function orbitThrough(
  lat: number,
  lon: number,
  inclination: number,
): { plane: OrbitPlane; angle: number } {
  const site = latLonToVector3(lat, lon, 1);
  // The plane's normal is (sin i sin N, cos i, sin i cos N); the site must lie in the plane.
  const k = -Math.tan(lat * DEG) / Math.tan(inclination);
  if (!(Math.abs(k) <= 1)) {
    throw new RangeError(`An orbit inclined ${inclination} rad never passes over latitude ${lat}`);
  }
  const offset = Math.atan2(site[2], site[0]);
  const candidates = [Math.asin(k) - offset, Math.PI - Math.asin(k) - offset].map(
    (ascendingNode) => {
      const plane = { ascendingNode, inclination };
      const [x, , z] = rotateX(rotateY(site, -ascendingNode), -inclination);
      const angle = Math.atan2(-z, x);
      const northbound = orbitPoint(plane, angle + 1e-3, 1)[1] > site[1];
      return { plane, angle, northbound };
    },
  );
  const { plane, angle } = candidates.find((candidate) => candidate.northbound) ?? candidates[0]!;
  return { plane, angle };
}

/** Whether the sphere of `radius` at the origin stands between `eye` and `point`. */
export function hiddenBehindSphere(point: Vec3, eye: Vec3, radius: number): boolean {
  const ray = sub(point, eye);
  const length = Math.hypot(ray[0], ray[1], ray[2]);
  if (length === 0) return false;
  const direction: Vec3 = [ray[0] / length, ray[1] / length, ray[2] / length];
  const b = dot(eye, direction);
  const discriminant = b * b - (dot(eye, eye) - radius * radius);
  if (discriminant <= 0) return false;
  const entry = -b - Math.sqrt(discriminant);
  return entry > 0 && entry < length;
}

/** Angles that put the camera on the line from the centre through `direction`. */
export function viewAngles([x, y, z]: Vec3): OrbitAngles {
  const radius = Math.hypot(x, y, z) || 1;
  return {
    azimuth: Math.atan2(x, z),
    polar: Math.acos(Math.max(-1, Math.min(1, y / radius))),
  };
}

export function cameraPosition({ azimuth, polar }: OrbitAngles, distance: number): Vec3 {
  const ring = distance * Math.sin(polar);
  return [ring * Math.sin(azimuth), distance * Math.cos(polar), ring * Math.cos(azimuth)];
}

/** `to` shifted by whole turns so it is as close as possible to `from` (short way round). */
export function nearestAngle(from: number, to: number): number {
  const delta = ((((to - from) % TWO_PI) + TWO_PI * 1.5) % TWO_PI) - Math.PI;
  return from + delta;
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

/**
 * Where a world point lands in the frame of a camera orbiting the origin and
 * looking at it with +Y up (what OrbitControls does). Used to place HTML
 * markers over the static poster exactly where the live scene draws them.
 */
export function projectToView(point: Vec3, camera: ViewCamera): ViewProjection {
  const eye = cameraPosition(camera.angles, camera.distance);
  const forward = normalize([-eye[0], -eye[1], -eye[2]]);
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const relative = sub(point, eye);
  const depth = dot(relative, forward);
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
  const ndcX = dot(relative, right) / (depth * tanHalf * (camera.aspect ?? 1));
  const ndcY = dot(relative, up) / (depth * tanHalf);
  const towardsCamera = normalize(sub(eye, point));
  return {
    x: (ndcX + 1) / 2,
    y: (1 - ndcY) / 2,
    facing: dot(normalize(point), towardsCamera),
  };
}

export interface Damped {
  value: number;
  velocity: number;
}

/**
 * Critically damped approach of `current` to `target` over roughly
 * `smoothTime` seconds (Unity's SmoothDamp): eases in and out, never overshoots
 * a fixed target, and carries velocity across a moving one.
 */
export function smoothDamp(
  current: number,
  target: number,
  velocity: number,
  smoothTime: number,
  dt: number,
): Damped {
  const omega = 2 / Math.max(smoothTime, 1e-4);
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity + omega * change) * dt;
  return {
    value: target + (change + temp) * decay,
    velocity: (velocity - omega * temp) * decay,
  };
}
