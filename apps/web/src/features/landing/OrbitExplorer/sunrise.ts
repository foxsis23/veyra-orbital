/*
 * "Next sunrise aboard": where a circular low orbit leaves the Earth's shadow.
 * The shadow is modelled as a cylinder of one Earth radius behind the planet
 * (no penumbra; good to a few seconds at 400 km). Angles along the orbit are
 * measured from orbital noon, the point nearest the sun.
 */
import { STATION_ORBIT_RADIUS } from "../../earth/geo";

export interface SunriseOrbit {
  /** Seconds per orbit. */
  periodSeconds: number;
  /** Orbit radius in Earth radii. */
  radius: number;
  /** Angle between the orbit plane and the sun direction, radians. */
  betaRad: number;
  /** A moment (ms since the Unix epoch) when the station was at orbital noon. */
  epochMs: number;
}

export interface SunriseCountdown {
  /** Seconds until the station next leaves the shadow. */
  seconds: number;
  /** Whether the station is in the Earth's shadow now. */
  inShadow: boolean;
}

/** The station: 400 km up, 92.7 min per orbit, a typical beta angle. Epoch is fictional. */
export const STATION_ORBIT: SunriseOrbit = {
  periodSeconds: 5562,
  radius: STATION_ORBIT_RADIUS,
  betaRad: 0.35,
  epochMs: Date.UTC(2031, 2, 14, 6, 0, 0),
};

const TWO_PI = Math.PI * 2;

/**
 * Orbit angle from noon to sunset (half the sunlit arc); sunrise is at
 * 2π minus this. Null when the orbit never enters the shadow (high beta).
 */
export function sunsetAngle({ radius, betaRad }: SunriseOrbit): number | null {
  // In shadow when behind the planet and within one radius of the sun axis:
  // r²(1 − cos²β cos²u) < 1 with cos u < 0.
  const cosShadowHalf = Math.sqrt(1 - 1 / (radius * radius)) / Math.cos(betaRad);
  if (!(cosShadowHalf < 1)) return null;
  return Math.PI - Math.acos(cosShadowHalf);
}

/** Time to the next sunrise at `nowMs`, or null if this orbit has no night. */
export function sunriseCountdown(nowMs: number, orbit: SunriseOrbit): SunriseCountdown | null {
  const sunset = sunsetAngle(orbit);
  if (sunset === null) return null;
  const sunrise = TWO_PI - sunset;
  const elapsed = (nowMs - orbit.epochMs) / 1000 / orbit.periodSeconds;
  const angle = (elapsed - Math.floor(elapsed)) * TWO_PI;
  const ahead = angle < sunrise ? sunrise - angle : TWO_PI - angle + sunrise;
  return {
    seconds: (ahead / TWO_PI) * orbit.periodSeconds,
    inShadow: angle > sunset && angle < sunrise,
  };
}

/** Whole seconds as mm:ss. */
export function formatCountdown(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`;
}
