import { useMemo } from "react";
import {
  AddEquation,
  BackSide,
  Color,
  CustomBlending,
  OneFactor,
  ShaderMaterial,
  Vector3,
  ZeroFactor,
} from "three";
import { EARTH_RADIUS } from "./geo";
import { atmosphereFragmentShader, atmosphereVertexShader } from "./shaders";
import { useDisposable } from "./useDisposable";

/** Shell radius: tall enough that the exponential glow has faded out at its edge. */
const SHELL_RADIUS = EARTH_RADIUS * 1.12;
/** Glow scale height as a fraction of the Earth radius (thin, like the real limb). */
const SCALE_HEIGHT = 0.008;
const DAY_COLOR = new Color("#78a9ff");
const TWILIGHT_COLOR = new Color("#ffb46b");

interface AtmosphereProps {
  sunDirection: Vector3;
  segments: number;
  intensity: number;
}

/** Back-side shell with additive blending: a thin, cool rim that warms at the terminator. */
export function Atmosphere({ sunDirection, segments, intensity }: AtmosphereProps) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        side: BackSide,
        // Pure additive light: colour adds, destination alpha is left untouched, so
        // the transparent canvas never darkens the page behind the glow.
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uSunDirection: { value: sunDirection },
          // The system group only rotates, so the planet centre stays at the origin.
          uCenter: { value: new Vector3(0, 0, 0) },
          uPlanetRadius: { value: EARTH_RADIUS },
          uScaleHeight: { value: SCALE_HEIGHT },
          uDayColor: { value: DAY_COLOR },
          uTwilightColor: { value: TWILIGHT_COLOR },
          uIntensity: { value: intensity },
        },
      }),
    [sunDirection, intensity],
  );
  useDisposable(material);

  return (
    <mesh material={material} renderOrder={2}>
      <sphereGeometry args={[SHELL_RADIUS, segments, segments / 2]} />
    </mesh>
  );
}
