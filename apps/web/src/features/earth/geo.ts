/** Scene units: the Earth's radius is 1. */
export const EARTH_RADIUS = 1;

/** Mean Earth radius in km, to convert real altitudes into scene units. */
const EARTH_RADIUS_KM = 6371;

/** Station altitude (km) and inclination (degrees), ISS-like. */
export const STATION_ALTITUDE_KM = 400;
export const STATION_INCLINATION_DEG = 51.6;

export const STATION_ORBIT_RADIUS = EARTH_RADIUS * (1 + STATION_ALTITUDE_KM / EARTH_RADIUS_KM);

/**
 * Veyra Spaceport (fictional), on Florida's Atlantic coast. The explorer's orbit
 * is laid through it, so the ground track starts at the launch pad.
 */
export const VEYRA_SPACEPORT = { lat: 27.65, lon: -80.36 } as const;

export interface Hotspot {
  id: string;
  lat: number;
  lon: number;
  label: string;
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Geographic coordinates to a point on a sphere centred at the origin, in the
 * same frame as three's SphereGeometry UVs with an equirectangular texture:
 * lon 0 faces +X, lon 90E faces -Z, the north pole is +Y.
 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius: number,
): [number, number, number] {
  const polar = (90 - lat) * DEG_TO_RAD;
  const azimuth = (lon + 180) * DEG_TO_RAD;
  const ring = radius * Math.sin(polar);
  return [-ring * Math.cos(azimuth), radius * Math.cos(polar), ring * Math.sin(azimuth)];
}
