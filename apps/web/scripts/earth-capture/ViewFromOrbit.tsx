/*
 * Dev-only stills for the Station section: views from a window in orbit.
 * Same Earth and atmosphere as the live scene; the camera sits above a real
 * place and looks along a heading, tilted below the horizon. Capture-only
 * extras (an aurora oval) live here, not in the shipped scene.
 * Served at /scripts/earth-capture/?scene=view&view=<id>.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, Vector3 } from "three";
import { Atmosphere } from "../../src/features/earth/Atmosphere";
import { Earth } from "../../src/features/earth/Earth";
import { latLonToVector3 } from "../../src/features/earth/geo";
import { PRESETS, type PresetConfig } from "../../src/features/earth/presets";
import { earthTextureUrls } from "../../src/features/earth/textures";

interface ViewSpec {
  /** Ground point under the camera. */
  lat: number;
  lon: number;
  /** Camera distance from the centre, Earth radii. */
  distance: number;
  /** Compass heading of the view, degrees (0 north, 90 east). */
  heading: number;
  /** Degrees below the local horizontal. The limb sits acos(1 / distance) below it. */
  tilt: number;
  fov: number;
  /** Subsolar point: where the sun is overhead. */
  sun: { lat: number; lon: number };
  atmosphere: number;
  aurora?: boolean;
  /** Scales the sun glint's tight core (1 = shipped scene). Up close it blows out to white. */
  glintCore?: number;
  /** Night side: add the faint airglow line and soften the city lights. */
  night?: boolean;
  /** Screen roll, degrees: a window is rarely level with the horizon. */
  roll?: number;
}

export const VIEWS: Readonly<Record<string, ViewSpec>> = {
  // Night pass over Norway, looking north into the auroral oval.
  aurora: {
    lat: 52,
    lon: 10,
    distance: 1.14,
    heading: 0,
    tilt: 36,
    fov: 50,
    sun: { lat: -20, lon: -170 },
    atmosphere: 0.5,
    night: true,
    aurora: true,
    roll: -4,
  },
  // Dawn line over the Pacific: the sun just under the limb ahead.
  sunrise: {
    lat: 5,
    lon: -150,
    distance: 1.13,
    heading: 90,
    tilt: 22,
    fov: 46,
    sun: { lat: 2, lon: -40 },
    atmosphere: 0.75,
    roll: 7,
  },
  // Midday over the Bahamas banks: shallow turquoise water, cloud streets.
  ocean: {
    lat: 17,
    lon: -78,
    distance: 1.15,
    heading: 10,
    tilt: 42,
    fov: 40,
    sun: { lat: 30, lon: -70 },
    atmosphere: 0.45,
  },
  // Night over the Nile and its delta, the Mediterranean beyond.
  cities: {
    lat: 19,
    lon: 31,
    distance: 1.14,
    heading: 0,
    tilt: 34,
    fov: 44,
    sun: { lat: -15, lon: -150 },
    atmosphere: 0.45,
    night: true,
    roll: -2,
  },
  // Cabin windows. Ascent: a single window, the sun low over the Atlantic.
  "cabin-ascent": {
    lat: 15,
    lon: -14,
    distance: 1.12,
    heading: 280,
    tilt: 33,
    fov: 42,
    sun: { lat: 12, lon: -98 },
    glintCore: 0.12,
    atmosphere: 0.5,
  },
  // Orbit: the panoramic window, the Mediterranean and the Alps along the limb.
  "cabin-orbit": {
    lat: 28,
    lon: 18,
    distance: 1.12,
    heading: 0,
    tilt: 30,
    fov: 30,
    sun: { lat: 20, lon: 0 },
    atmosphere: 0.5,
  },
  // Zenith: the cupola, facing down onto India and the Himalaya. Framed from higher up
  // than the station flies so the ~10 km/px texture reads crisp, with the limb in view.
  "cabin-zenith": {
    lat: 16,
    lon: 82,
    distance: 1.6,
    heading: 15,
    tilt: 62,
    fov: 48,
    sun: { lat: 20, lon: 70 },
    atmosphere: 0.5,
  },
};

const UP = new Vector3(0, 1, 0);

/** Camera position and orientation vectors for a view. */
function frame(view: ViewSpec) {
  const position = new Vector3(...latLonToVector3(view.lat, view.lon, view.distance));
  const up = position.clone().normalize();
  // Local north: the polar axis projected onto the tangent plane.
  const north = UP.clone()
    .sub(up.clone().multiplyScalar(UP.dot(up)))
    .normalize();
  const east = north.clone().cross(up).normalize();
  const h = (view.heading * Math.PI) / 180;
  const horizontal = north.multiplyScalar(Math.cos(h)).add(east.multiplyScalar(Math.sin(h)));
  const t = (view.tilt * Math.PI) / 180;
  const forward = horizontal
    .clone()
    .multiplyScalar(Math.cos(t))
    .sub(up.clone().multiplyScalar(Math.sin(t)));
  return { position, up, forward };
}

/*
 * Night-side light the shipped scene has no need for: the auroral oval and
 * the thin airglow line. Both are additive shells; brightness scales with the
 * path length through the shell, so they gather into lines at grazing angles.
 */
const MAGNETIC_POLE = new Vector3(...latLonToVector3(80.6, -72.7, 1)).normalize();
/** Many thin shells: fewer show as slices (moire) where the view grazes them. */
const AURORA_SHELLS = 64;
const AURORA_GAIN = 0.11;
const AIRGLOW_GAIN = 0.008;
/** City light strength on night frames, relative to the shipped scene. */
const CITY_SCALE = 0.6;

const shellVertex = /* glsl */ `
  varying vec3 vDir;
  varying vec3 vWorld;
  void main() {
    vDir = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const PATH_LENGTH = /* glsl */ `
  float pathLength() {
    vec3 view = normalize(cameraPosition - vWorld);
    return 1.0 / max(abs(dot(view, normalize(vWorld))), 0.06);
  }
`;

const auroraFragment = /* glsl */ `
  uniform vec3 uPole;
  uniform float uHeight; // 0 bottom shell, 1 top shell
  uniform float uGain;
  varying vec3 vDir;
  varying vec3 vWorld;
  ${PATH_LENGTH}
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  float noise(float x) {
    float i = floor(x); float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
  }
  void main() {
    float magLat = degrees(asin(clamp(dot(vDir, uPole), -1.0, 1.0)));
    vec3 ref = normalize(cross(uPole, vec3(0.0, 1.0, 0.0)));
    vec3 ref2 = cross(uPole, ref);
    float lonAngle = atan(dot(vDir, ref2), dot(vDir, ref));
    // The oval wanders in latitude; rays and folds break it into curtains.
    float centre = 66.5 + 1.4 * sin(lonAngle * 6.0) + 0.6 * sin(lonAngle * 17.0 + 1.3);
    float band = exp(-pow((magLat - centre) / 0.9, 2.0));
    float rays = pow(noise(lonAngle * 520.0), 2.0) * 0.9 + 0.2;
    float folds = 0.4 + 0.6 * noise(lonAngle * 46.0 + 7.0);
    // Sharp lower edge, slow fade upward; the top shifts to violet.
    float falloff = exp(-uHeight * 2.4) * smoothstep(0.0, 0.08, uHeight + 0.03);
    vec3 color = mix(vec3(0.3, 1.0, 0.55), vec3(0.6, 0.3, 0.85), smoothstep(0.4, 1.0, uHeight));
    float a = band * rays * folds * falloff * uGain * pathLength() * (18.0 / float(SHELLS));
    gl_FragColor = vec4(color * a, 1.0);
  }
`;

const airglowFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGain;
  varying vec3 vDir;
  varying vec3 vWorld;
  ${PATH_LENGTH}
  void main() {
    float p = pathLength();
    gl_FragColor = vec4(uColor * uGain * p * p * 0.06, 1.0);
  }
`;

function shellMaterial(fragmentShader: string, uniforms: Record<string, { value: unknown }>) {
  return new ShaderMaterial({
    vertexShader: shellVertex,
    fragmentShader,
    uniforms,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}

function Aurora({ gain }: { gain: number }) {
  const materials = useMemo(
    () =>
      Array.from({ length: AURORA_SHELLS }, (_, i) =>
        shellMaterial(`#define SHELLS ${AURORA_SHELLS}\n${auroraFragment}`, {
          uPole: { value: MAGNETIC_POLE },
          uHeight: { value: i / (AURORA_SHELLS - 1) },
          uGain: { value: gain },
        }),
      ),
    [gain],
  );
  return (
    <>
      {materials.map((material, i) => (
        <mesh key={i} material={material} scale={1.016 + (i / (AURORA_SHELLS - 1)) * 0.035}>
          <sphereGeometry args={[1, 512, 256]} />
        </mesh>
      ))}
    </>
  );
}

function Airglow({ gain }: { gain: number }) {
  const material = useMemo(
    () =>
      shellMaterial(airglowFragment, {
        uColor: { value: new Color("#8fd6a0") },
        uGain: { value: gain },
      }),
    [gain],
  );
  return (
    <mesh material={material} scale={1.014}>
      <sphereGeometry args={[1, 512, 256]} />
    </mesh>
  );
}

/** Night frames: the shipped city colour is tuned for the hero's distance; up close it blooms. */
function SoftenCities({ scale }: { scale: number }) {
  const scene = useThree((state) => state.scene);
  useLayoutEffect(() => {
    scene.traverse((object) => {
      const material = (object as { material?: unknown }).material;
      if (material instanceof ShaderMaterial && material.uniforms.uCityColor) {
        material.uniforms.uCityColor = {
          value: (material.uniforms.uCityColor.value as Color).clone().multiplyScalar(scale),
        };
      }
    });
  }, [scene, scale]);
  return null;
}

/** The shipped glint term, as it appears in the Earth fragment shader. */
const GLINT_CORE = "pow(nDotH, 700.0) * 0.55";

/** Capture-only: tones the glint's hot core down to a soft specular by patching the shader. */
function SoftenGlint({ scale }: { scale: number }) {
  const scene = useThree((state) => state.scene);
  useLayoutEffect(() => {
    scene.traverse((object) => {
      const material = (object as { material?: unknown }).material;
      if (material instanceof ShaderMaterial && material.fragmentShader.includes(GLINT_CORE)) {
        material.fragmentShader = material.fragmentShader.replace(
          GLINT_CORE,
          `pow(nDotH, 700.0) * ${(0.55 * scale).toFixed(4)}`,
        );
        material.needsUpdate = true;
      }
    });
  }, [scene, scale]);
  return null;
}

function Rig({ view, onReady }: { view: ViewSpec; onReady: () => void }) {
  const camera = useThree((state) => state.camera);
  const done = useRef(false);

  useLayoutEffect(() => {
    const { position, up, forward } = frame(view);
    camera.position.copy(position);
    camera.up.copy(up);
    camera.lookAt(position.clone().add(forward));
    camera.rotateZ(((view.roll ?? 0) * Math.PI) / 180);
    camera.near = 0.001;
    camera.far = 10;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [camera, view]);

  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => requestAnimationFrame(onReady));
  });
  return null;
}

export function ViewFromOrbit({ id, onReady }: { id: string; onReady: () => void }) {
  const view = VIEWS[id] ?? VIEWS.ocean!;
  const clockRef = useRef(0);
  const urls = useMemo(() => earthTextureUrls(false), []);
  const sunDirection = useMemo(
    () => new Vector3(...latLonToVector3(view.sun.lat, view.sun.lon, 1)).normalize(),
    [view],
  );
  const config: PresetConfig = {
    ...PRESETS.hero,
    fov: view.fov,
    sunDirection: [sunDirection.x, sunDirection.y, sunDirection.z],
    systemRotation: [0, 0, 0],
    initialSpin: 0,
    spinSpeed: 0,
    cloudDrift: 0,
    atmosphere: view.atmosphere,
  };
  return (
    <Canvas
      dpr={2}
      frameloop="always"
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: view.fov }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <Suspense fallback={null}>
        <Earth
          textureUrls={urls}
          sunDirection={sunDirection}
          config={config}
          clockRef={clockRef}
          segments={512}
        />
        <Atmosphere sunDirection={sunDirection} segments={512} intensity={view.atmosphere} />
        {view.aurora && <Aurora gain={AURORA_GAIN} />}
        {view.night && <Airglow gain={AIRGLOW_GAIN} />}
        {view.night && <SoftenCities scale={CITY_SCALE} />}
        {view.glintCore !== undefined && <SoftenGlint scale={view.glintCore} />}
        <Rig view={view} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
