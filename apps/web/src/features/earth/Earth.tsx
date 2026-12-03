import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import {
  Color,
  type Group,
  NoColorSpace,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  type Vector3,
} from "three";
import { EARTH_RADIUS } from "./geo";
import type { PresetConfig } from "./presets";
import {
  cloudsFragmentShader,
  cloudsVertexShader,
  earthFragmentShader,
  earthVertexShader,
} from "./shaders";
import type { EarthTextureUrls } from "./textures";
import { useDisposable } from "./useDisposable";
import { useSyncedRef } from "./useSyncedRef";

/** Warm sodium-lamp city lights, from the sunrise accent (--color-sunrise #e6c992). */
const CITY_COLOR = new Color("#ffc985").multiplyScalar(1.7);
const TWILIGHT_COLOR = new Color("#ffb27a");
const RIM_COLOR = new Color("#6fa6ff").multiplyScalar(0.9);
const EXPOSURE = 1.45;
const CLOUD_ALTITUDE = 1.008;

interface EarthProps {
  textureUrls: EarthTextureUrls;
  sunDirection: Vector3;
  config: PresetConfig;
  /** Scene clock in seconds, advanced by the parent. */
  clockRef: RefObject<number>;
  /** Rendered inside the spinning globe frame (e.g. hotspot markers). */
  children?: ReactNode;
  segments: number;
  /** When given, the globe's spin (radians past `initialSpin`) instead of the steady clock spin. */
  spinRef?: RefObject<number>;
}

function prepare(texture: Texture, colour: boolean, anisotropy: number): void {
  texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  // Horizontal repeat keeps mip sampling continuous across the dateline seam.
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
}

/** Day/night globe with a drifting cloud layer that also casts soft shadows. */
export function Earth({
  textureUrls,
  sunDirection,
  config,
  clockRef,
  children,
  segments,
  spinRef: externalSpinRef,
}: EarthProps) {
  // One call so the three images load in parallel; the result matches the input order.
  const [day, night, clouds] = useLoader(TextureLoader, [
    textureUrls.day,
    textureUrls.night,
    textureUrls.clouds,
  ]) as [Texture, Texture, Texture];
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  const spinRef = useRef<Group>(null);

  useLayoutEffect(() => {
    const anisotropy = Math.min(8, maxAnisotropy);
    prepare(day, true, anisotropy);
    // Night lights are an 8-bit sRGB-encoded image like the day map; decoding to linear
    // also deepens the falloff around each city, which keeps the clusters crisp.
    prepare(night, true, anisotropy);
    prepare(clouds, false, anisotropy);
  }, [day, night, clouds, maxAnisotropy]);

  const earthMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: earthVertexShader,
        fragmentShader: earthFragmentShader,
        uniforms: {
          uDay: { value: day },
          uNight: { value: night },
          uClouds: { value: clouds },
          uSunDirection: { value: sunDirection },
          uCityColor: { value: CITY_COLOR },
          uTwilightColor: { value: TWILIGHT_COLOR },
          uRimColor: { value: RIM_COLOR },
          uCloudOffset: { value: 0 },
          uExposure: { value: EXPOSURE },
        },
      }),
    [day, night, clouds, sunDirection],
  );

  const cloudMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: cloudsVertexShader,
        fragmentShader: cloudsFragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uClouds: { value: clouds },
          uSunDirection: { value: sunDirection },
          uTwilightColor: { value: TWILIGHT_COLOR },
          uCloudOffset: { value: 0 },
          uExposure: { value: EXPOSURE },
        },
      }),
    [clouds, sunDirection],
  );

  // Textures stay in useLoader's cache (instant remount); only their GPU copies are freed.
  useDisposable(earthMaterial, cloudMaterial, day, night, clouds);
  const earthMaterialRef = useSyncedRef(earthMaterial);
  const cloudMaterialRef = useSyncedRef(cloudMaterial);

  useFrame(() => {
    const t = clockRef.current ?? 0;
    const spin = externalSpinRef ? (externalSpinRef.current ?? 0) : t * config.spinSpeed;
    if (spinRef.current) spinRef.current.rotation.y = config.initialSpin + spin;
    // Shared offset keeps cloud shadows under their clouds.
    const offset = (t * config.cloudDrift) % 1;
    earthMaterialRef.current.uniforms.uCloudOffset!.value = offset;
    cloudMaterialRef.current.uniforms.uCloudOffset!.value = offset;
  });

  return (
    <group ref={spinRef}>
      <mesh material={earthMaterial}>
        <sphereGeometry args={[EARTH_RADIUS, segments, segments / 2]} />
      </mesh>
      <mesh material={cloudMaterial} scale={CLOUD_ALTITUDE} renderOrder={1}>
        <sphereGeometry args={[EARTH_RADIUS, segments, segments / 2]} />
      </mesh>
      {children}
    </group>
  );
}
