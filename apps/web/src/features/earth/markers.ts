import { AdditiveBlending, Color, ShaderMaterial } from "three";
import { glowVertexShader, markerFragmentShader } from "./shaders";

/** The sunrise accent (--color-sunrise). */
export const MARKER_COLOR = new Color("#e6c992");
/** A slow breath outward every few seconds, not a blink. */
export const PULSE_SECONDS = 2.8;

interface MarkerOptions {
  /** Hotspots on the surface skip it (a flat billboard would be cut by the curve). */
  depthTest: boolean;
  /** Strength of the bright centre dot: 0 leaves just the ring and halo (around the station). */
  core: number;
}

/** Pulsing ring marker material; advance `uPulse` (0-1) every frame. */
export function createMarkerMaterial({ depthTest, core }: MarkerOptions): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: glowVertexShader,
    fragmentShader: markerFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: MARKER_COLOR },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
      uCore: { value: core },
    },
  });
}

/** Pulse phase (0-1) at scene time `seconds`. */
export function markerPulse(seconds: number): number {
  return (seconds / PULSE_SECONDS) % 1;
}
