import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type Ref,
  type RefObject,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { type PerspectiveCamera, Vector3 } from "three";
import { Atmosphere } from "./Atmosphere";
import { Earth } from "./Earth";
import { type ExplorerHandle, ExplorerControls } from "./ExplorerControls";
import type { Hotspot } from "./geo";
import { GroundTrack } from "./GroundTrack";
import { Hotspots } from "./Hotspots";
import {
  type EarthPreset,
  EXPLORER_FIT_RADIUS,
  explorerDistance,
  heroPitch,
  HERO_CAMERA_DISTANCE,
  PRESETS,
  type PresetConfig,
} from "./presets";
import { Station } from "./Station";
import { earthTextureUrls, isMobileDevice } from "./textures";

export interface EarthSceneProps {
  preset: EarthPreset;
  /** Interactive mode (Orbit Explorer); controls are layered on by the caller. */
  interactive?: boolean;
  hotspots?: readonly Hotspot[];
  onHotspot?: (id: string) => void;
  /** Render continuously when true; render on demand (i.e. pause) when false. */
  active: boolean;
  /** Fires once, after the first fully textured frame has rendered. */
  onReady?: () => void;
  /** WebGL context lost: the caller should fall back to the poster. */
  onContextLost?: () => void;
  /** Start the animation clock at this many seconds (poster capture). */
  startTime?: number;
  /** Interactive only: the selected hotspot, which the camera turns to face. */
  selectedId?: string | null;
  /** Interactive only: makes the station selectable; `onHotspot` reports this id. */
  stationId?: string;
  /** Interactive only: draws the ground track; highlighted while this id is selected. */
  groundTrackId?: string;
  /** Interactive only: lets the page turn the globe (arrow keys). */
  handleRef?: Ref<ExplorerHandle>;
}

/** Limb apex height in NDC for the hero (-1 bottom, 1 top): ~35% up from the bottom. */
const HERO_LIMB_Y = -0.3;
/** Long frame gaps (tab switch, demand mode) must not jump the animation. */
const MAX_FRAME_DELTA = 0.1;

const NO_HOTSPOTS: readonly Hotspot[] = [];

/**
 * Marks the interactive canvas wrapper (the element OrbitControls connects to).
 * OrbitControls writes an inline `touch-action: none` on every connect(), which
 * would trap the page's scroll under a finger; a stylesheet `!important` rule
 * (index.css) beats any inline value, so `pan-y` survives reconnects: vertical
 * swipes scroll the page, horizontal ones turn the globe.
 */
export const INTERACTIVE_CANVAS_CLASS = "earth-canvas-interactive";

interface CameraRigProps {
  preset: EarthPreset;
  config: PresetConfig;
  clockRef: RefObject<number>;
}

function CameraRig({ preset, config, clockRef }: CameraRigProps) {
  const get = useThree((state) => state.get);
  const aspect = useThree((state) => state.size.width / Math.max(state.size.height, 1));
  const pitch = heroPitch(config.fov, HERO_LIMB_Y);

  useLayoutEffect(() => {
    const camera = get().camera as PerspectiveCamera;
    camera.fov = config.fov;
    camera.near = 0.01;
    camera.far = 20;
    if (preset === "hero") {
      camera.position.set(0, 0, HERO_CAMERA_DISTANCE);
    } else {
      // Keep the viewing direction (the visitor may have turned the globe); refit the distance.
      camera.position.setLength(explorerDistance(config.fov, aspect, EXPLORER_FIT_RADIUS));
    }
    camera.updateProjectionMatrix();
  }, [get, preset, config.fov, aspect]);

  useFrame(({ camera }) => {
    const t = clockRef.current ?? 0;
    if (preset === "hero") {
      // Look up over the horizon, with a slow, barely-there sway.
      const sway = config.drift;
      camera.rotation.set(
        pitch + Math.sin(t * 0.11) * sway * 0.5,
        Math.sin(t * 0.07) * sway,
        0,
        "YXZ",
      );
    } else {
      camera.lookAt(0, 0, 0);
    }
  });

  return null;
}

interface SceneClockProps {
  clockRef: RefObject<number>;
  onReady?: () => void;
}

function SceneClock({ clockRef, onReady }: SceneClockProps) {
  const readyRef = useRef(false);
  // Default priority on purpose: a positive priority would switch off R3F's own render.
  useFrame((_, delta) => {
    clockRef.current = (clockRef.current ?? 0) + Math.min(delta, MAX_FRAME_DELTA);
    if (readyRef.current) return;
    readyRef.current = true;
    // This frame renders right after the callback; report on the next tick, once it is on screen.
    requestAnimationFrame(() => onReady?.());
  });
  return null;
}

function ContextLossWatcher({ onContextLost }: { onContextLost?: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    if (!onContextLost) return;
    // Deliberately no preventDefault(): we never try to restore the context. The
    // caller unmounts the canvas and shows the poster for the rest of the visit.
    const handle = () => onContextLost();
    canvas.addEventListener("webglcontextlost", handle);
    return () => canvas.removeEventListener("webglcontextlost", handle);
  }, [canvas, onContextLost]);
  return null;
}

type ExplorerProps = Pick<
  EarthSceneProps,
  "interactive" | "selectedId" | "stationId" | "groundTrackId" | "handleRef"
>;

interface WorldProps extends ExplorerProps {
  preset: EarthPreset;
  hotspots: readonly Hotspot[];
  onHotspot?: (id: string) => void;
  onReady?: () => void;
  startTime: number;
  mobile: boolean;
}

function World({
  preset,
  hotspots,
  onHotspot,
  onReady,
  startTime,
  mobile,
  interactive = false,
  selectedId = null,
  stationId,
  groundTrackId,
  handleRef,
}: WorldProps) {
  const config = PRESETS[preset];
  const clockRef = useRef(startTime);
  const spinRef = useRef(startTime * config.spinSpeed);
  const textureUrls = useMemo(() => earthTextureUrls(mobile), [mobile]);
  const sunDirection = useMemo(
    () => new Vector3(...config.sunDirection).normalize(),
    [config.sunDirection],
  );
  const segments = mobile ? 96 : 160;
  const station = (
    <Station
      config={config.station}
      sunDirection={sunDirection}
      clockRef={clockRef}
      onSelect={interactive && stationId && onHotspot ? () => onHotspot(stationId) : undefined}
      selected={stationId !== undefined && selectedId === stationId}
    />
  );
  const stationInGlobe = config.station.frame === "globe";

  return (
    <>
      <CameraRig preset={preset} config={config} clockRef={clockRef} />
      <SceneClock clockRef={clockRef} onReady={onReady} />
      {interactive && (
        <ExplorerControls
          clockRef={clockRef}
          spinRef={spinRef}
          spinSpeed={config.spinSpeed}
          hotspots={hotspots}
          stationId={stationId}
          selectedId={selectedId}
          handleRef={handleRef}
        />
      )}
      <ambientLight intensity={0.06} />
      <directionalLight position={sunDirection.clone().multiplyScalar(10)} intensity={3} />
      <group rotation={config.systemRotation}>
        <Earth
          textureUrls={textureUrls}
          sunDirection={sunDirection}
          config={config}
          clockRef={clockRef}
          segments={segments}
          spinRef={interactive ? spinRef : undefined}
        >
          {hotspots.length > 0 && (
            <Hotspots
              hotspots={hotspots}
              onHotspot={onHotspot}
              clockRef={clockRef}
              selectedId={selectedId}
            />
          )}
          {interactive && groundTrackId && (
            <GroundTrack highlighted={selectedId === groundTrackId} />
          )}
          {stationInGlobe && station}
        </Earth>
        <Atmosphere sunDirection={sunDirection} segments={segments} intensity={config.atmosphere} />
        {!stationInGlobe && station}
      </group>
    </>
  );
}

/** The R3F Earth. Loaded lazily by LazyEarth; never part of the initial chunk. */
export default function EarthScene({
  preset,
  interactive = false,
  hotspots = NO_HOTSPOTS,
  onHotspot,
  active,
  onReady,
  onContextLost,
  startTime = 0,
  ...explorerProps
}: EarthSceneProps) {
  const mobile = useMemo(() => isMobileDevice(), []);

  return (
    <Canvas
      dpr={[1, mobile ? 1.5 : 2]}
      frameloop={active ? "always" : "demand"}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
      camera={{ fov: PRESETS[preset].fov, near: 0.01, far: 20 }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      className={interactive ? INTERACTIVE_CANVAS_CLASS : undefined}
      style={{ pointerEvents: interactive ? "auto" : "none" }}
    >
      <ContextLossWatcher onContextLost={onContextLost} />
      <Suspense fallback={null}>
        <World
          preset={preset}
          hotspots={hotspots}
          onHotspot={onHotspot}
          onReady={onReady}
          startTime={startTime}
          mobile={mobile}
          interactive={interactive}
          {...explorerProps}
        />
      </Suspense>
    </Canvas>
  );
}
