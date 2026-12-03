/** One arrow-key press turns the globe 15°: clearly a step, never a jump. */
export const KEY_ROTATION_STEP = Math.PI / 12;

/** Camera rotation in radians, in OrbitControls' spherical terms. */
export interface RotationStep {
  azimuth: number;
  polar: number;
}

const KEY_STEPS: Readonly<Record<string, RotationStep>> = {
  // The camera moves the opposite way, so the surface follows the arrow (as when dragging).
  ArrowLeft: { azimuth: KEY_ROTATION_STEP, polar: 0 },
  ArrowRight: { azimuth: -KEY_ROTATION_STEP, polar: 0 },
  ArrowUp: { azimuth: 0, polar: KEY_ROTATION_STEP },
  ArrowDown: { azimuth: 0, polar: -KEY_ROTATION_STEP },
};

/** The rotation an arrow key asks for, or null for any other key. */
export function keyToRotation(key: string): RotationStep | null {
  return Object.hasOwn(KEY_STEPS, key) ? { ...KEY_STEPS[key]! } : null;
}
