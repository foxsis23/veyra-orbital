/**
 * The only path to the R3F scene: a dynamic import, so three/R3F land in their
 * own chunk. Kept in its own module so tests can assert it is never called.
 */
export function loadEarthScene(): Promise<typeof import("./EarthScene")> {
  return import("./EarthScene");
}
