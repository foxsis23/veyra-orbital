import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type ComponentRef,
  type Ref,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { stationWorld, surfaceWorld } from "./explorerView";
import type { Hotspot } from "./geo";
import { cameraPosition, nearestAngle, type OrbitAngles, smoothDamp, viewAngles } from "./orbit";
import { useSyncedRef } from "./useSyncedRef";

/** Imperative API for the HTML side (arrow keys on the focused globe). */
export interface ExplorerHandle {
  /** Turn the view by these spherical deltas (radians), smoothly. */
  rotateBy: (step: OrbitAngles) => void;
}

interface ExplorerControlsProps {
  clockRef: RefObject<number>;
  /** The globe's spin past its initial angle; advanced here while idle. */
  spinRef: RefObject<number>;
  /** Idle spin, radians per second. */
  spinSpeed: number;
  hotspots: readonly Hotspot[];
  /** The id that means "the station" (followed rather than faced once). */
  stationId?: string;
  selectedId: string | null;
  handleRef?: Ref<ExplorerHandle>;
}

/** Keep clear of the poles: OrbitControls flips its up vector there. */
const POLAR_MARGIN = 0.35;
/** Idle spin resumes this long after the last drag, key press or close. */
const RESUME_AFTER_S = 4;
/** Seconds for the idle spin to ease back up to speed (or down to rest). */
const SPIN_EASE_S = 1.5;
/** Smoothing times (seconds): flying to a place, stepping with a key, riding with the station. */
const FOCUS_SMOOTH_S = 0.7;
const STEP_SMOOTH_S = 0.28;
const FOLLOW_SMOOTH_S = 0.45;
const SETTLED_RAD = 5e-4;
/** Drag feel: a touch slower than the default, with a long, soft glide. */
const ROTATE_SPEED = 0.55;
const DAMPING = 0.06;
/** Frames longer than this (tab switch, demand mode) must not jump the tween. */
const MAX_DELTA = 0.1;

function clampPolar(polar: number): number {
  return Math.min(Math.PI - POLAR_MARGIN, Math.max(POLAR_MARGIN, polar));
}

function facing(direction: readonly [number, number, number]): OrbitAngles {
  const angles = viewAngles(direction);
  return { azimuth: angles.azimuth, polar: clampPolar(angles.polar) };
}

/**
 * Orbit Explorer camera: drag to rotate (no pan, no zoom, so the wheel and
 * vertical swipes keep scrolling the page), inertia, a slow idle spin that
 * pauses on any interaction, and smooth flights to the selected hotspot.
 */
export function ExplorerControls({
  clockRef,
  spinRef,
  spinSpeed,
  hotspots,
  stationId,
  selectedId,
  handleRef,
}: ExplorerControlsProps) {
  const camera = useThree((state) => state.camera);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef<OrbitAngles | null>(null);
  const smoothTime = useRef(FOCUS_SMOOTH_S);
  const velocity = useRef({ azimuth: 0, polar: 0 });
  const following = useRef(false);
  const dragging = useRef(false);
  const lastInteraction = useRef(Number.NEGATIVE_INFINITY);
  const spinVelocity = useRef(0);
  const selectedRef = useSyncedRef(selectedId);

  const now = () => clockRef.current ?? 0;

  const aim = (angles: OrbitAngles | null, smooth: number) => {
    goal.current = angles;
    smoothTime.current = smooth;
  };

  useEffect(() => {
    lastInteraction.current = clockRef.current ?? 0;
    following.current = selectedId !== null && selectedId === stationId;
    if (selectedId === null || following.current) {
      if (!following.current) goal.current = null;
      smoothTime.current = FOLLOW_SMOOTH_S;
      return;
    }
    const hotspot = hotspots.find((item) => item.id === selectedId);
    if (!hotspot) return;
    goal.current = facing(surfaceWorld(hotspot.lat, hotspot.lon, spinRef.current ?? 0));
    smoothTime.current = FOCUS_SMOOTH_S;
  }, [selectedId, stationId, hotspots, clockRef, spinRef]);

  useImperativeHandle(
    handleRef,
    () => ({
      rotateBy(step) {
        const base = goal.current ?? viewAngles(camera.position.toArray());
        following.current = false;
        lastInteraction.current = clockRef.current ?? 0;
        aim(
          { azimuth: base.azimuth + step.azimuth, polar: clampPolar(base.polar + step.polar) },
          STEP_SMOOTH_S,
        );
      },
    }),
    [camera, clockRef],
  );

  // OrbitControls sets `touch-action: none`, which would trap the page's scroll
  // under a finger. `pan-y` hands vertical swipes back to the browser (it then
  // cancels the pointer) and keeps horizontal swipes for turning the globe.
  useEffect(() => {
    const element = controlsRef.current?.domElement;
    if (element) element.style.touchAction = "pan-y";
  });

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_DELTA);
    const t = now();
    const idle =
      !dragging.current &&
      selectedRef.current === null &&
      goal.current === null &&
      t - lastInteraction.current > RESUME_AFTER_S;
    const spinTarget = idle ? spinSpeed : 0;
    spinVelocity.current += (spinTarget - spinVelocity.current) * Math.min(1, delta / SPIN_EASE_S);
    spinRef.current = (spinRef.current ?? 0) + spinVelocity.current * delta;

    if (following.current) {
      goal.current = facing(stationWorld(t, spinRef.current));
    }
    const target = goal.current;
    if (!target || dragging.current) return;

    const from = viewAngles(camera.position.toArray());
    const azimuth = smoothDamp(
      from.azimuth,
      nearestAngle(from.azimuth, target.azimuth),
      velocity.current.azimuth,
      smoothTime.current,
      delta,
    );
    const polar = smoothDamp(
      from.polar,
      target.polar,
      velocity.current.polar,
      smoothTime.current,
      delta,
    );
    velocity.current = { azimuth: azimuth.velocity, polar: polar.velocity };
    camera.position.set(
      ...cameraPosition({ azimuth: azimuth.value, polar: polar.value }, camera.position.length()),
    );

    const settled =
      Math.abs(nearestAngle(azimuth.value, target.azimuth) - azimuth.value) < SETTLED_RAD &&
      Math.abs(target.polar - polar.value) < SETTLED_RAD;
    if (settled && !following.current) {
      goal.current = null;
      velocity.current = { azimuth: 0, polar: 0 };
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={DAMPING}
      rotateSpeed={ROTATE_SPEED}
      minPolarAngle={POLAR_MARGIN}
      maxPolarAngle={Math.PI - POLAR_MARGIN}
      onStart={() => {
        dragging.current = true;
        following.current = false;
        goal.current = null;
        velocity.current = { azimuth: 0, polar: 0 };
        lastInteraction.current = now();
      }}
      onEnd={() => {
        dragging.current = false;
        lastInteraction.current = now();
      }}
    />
  );
}
