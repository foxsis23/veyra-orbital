/*
 * Dev-only still for the journey's Station chapter: our station model close to
 * the camera, back-lit by a sunrise on the Earth's limb. Same Earth, atmosphere
 * and station components as the live scene; only the framing is bespoke.
 * Served at /scripts/earth-capture/?scene=station.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Euler, type Group, Quaternion, Vector3 } from "three";
import { Atmosphere } from "../../src/features/earth/Atmosphere";
import { Earth } from "../../src/features/earth/Earth";
import { PRESETS, type PresetConfig } from "../../src/features/earth/presets";
import { StationModel } from "../../src/features/earth/Station";
import { earthTextureUrls } from "../../src/features/earth/textures";

/** Camera height (Earth radii from the centre) and field of view. */
const CAMERA_DISTANCE = 1.16;
const FOV = 32;
/** Where the limb apex sits on screen (NDC, -1 bottom). */
const LIMB_Y = -0.42;
/** How far below the limb the sun is (radians): the moment just before sunrise. */
const SUN_BELOW_LIMB = 0.012;
/** The sun rises a little right of centre, behind the station. */
const SUN_YAW = -0.07;

/** Station placement in camera space: right of centre, just above the limb glow. */
const STATION_OFFSET = new Vector3(0.0068, -0.0002, -0.066);
const STATION_SCALE = 0.026;
const STATION_TILT = new Euler(0.32, -0.55, 0.05, "YXZ");

const limbAngle = Math.asin(1 / CAMERA_DISTANCE);
const pitch = limbAngle + Math.atan(-LIMB_Y * Math.tan((FOV * Math.PI) / 360));

/** A sun direction pointing just under the limb, as seen from the camera. */
const sunDirection = new Vector3(
  0,
  Math.sin(limbAngle - SUN_BELOW_LIMB),
  -Math.cos(limbAngle - SUN_BELOW_LIMB),
)
  .applyEuler(new Euler(0, SUN_YAW, 0))
  .normalize();

const CONFIG: PresetConfig = {
  ...PRESETS.hero,
  fov: FOV,
  sunDirection: [sunDirection.x, sunDirection.y, sunDirection.z],
  systemRotation: [0, 0, 0],
  initialSpin: -0.4,
  spinSpeed: 0,
  cloudDrift: 0,
  atmosphere: 0.75,
};

function Rig({ onReady }: { onReady: () => void }) {
  const camera = useThree((state) => state.camera);
  const stationRef = useRef<Group>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    camera.position.set(0, 0, CAMERA_DISTANCE);
    camera.rotation.set(pitch, 0, 0, "YXZ");
    camera.near = 0.002;
    camera.far = 10;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const station = stationRef.current;
    if (!station) return;
    station.position.copy(camera.localToWorld(STATION_OFFSET.clone()));
    station.quaternion
      .copy(camera.quaternion)
      .multiply(new Quaternion().setFromEuler(STATION_TILT));
  }, [camera]);

  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => requestAnimationFrame(onReady));
  });

  return (
    <group ref={stationRef} scale={STATION_SCALE}>
      <StationModel />
    </group>
  );
}

export function StationCloseUp({ onReady }: { onReady: () => void }) {
  const clockRef = useRef(0);
  const urls = useMemo(() => earthTextureUrls(false), []);
  return (
    <Canvas
      dpr={2}
      frameloop="always"
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: FOV }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <ambientLight intensity={0.05} color="#8fa6c8" />
      <directionalLight
        position={sunDirection.clone().multiplyScalar(10)}
        intensity={4.2}
        color="#ffd9a8"
      />
      {/* Faint warm bounce from the glowing limb, so the hull is not pure black. */}
      <directionalLight position={[0, -1, 0.4]} intensity={0.18} color="#e6b780" />
      <Suspense fallback={null}>
        <Earth
          textureUrls={urls}
          sunDirection={sunDirection}
          config={CONFIG}
          clockRef={clockRef}
          segments={256}
        />
        <Atmosphere sunDirection={sunDirection} segments={256} intensity={CONFIG.atmosphere} />
        <Rig onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
