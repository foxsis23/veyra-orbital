import {
  Component,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "../../lib/cn";
import { whenIdleAfterLoad } from "../../lib/afterLoadIdle";
import { canRender3D } from "../../lib/device";
import { useReducedMotion } from "../../lib/motion";
import { EarthPoster } from "./EarthPoster";
import type { EarthSceneProps } from "./EarthScene";
import type { Hotspot } from "./geo";
import { loadEarthScene } from "./loadEarthScene";
import type { EarthPreset } from "./presets";

const EarthScene = lazy(loadEarthScene);

/** Start loading a little before the element scrolls into view. */
const NEAR_VIEWPORT_MARGIN = "200px";
/** Unmount (back to the poster) only once well clear of the viewport: 400px of hysteresis. */
const EXIT_VIEWPORT_MARGIN = "600px";

/** Touch-first and narrow: a phone, not a tablet or a touch laptop. */
const PHONE_QUERY = "(max-width: 767px) and (hover: none) and (pointer: coarse)";

function isPhone(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches;
}

const FADE = "transition-opacity duration-(--duration-base) ease-out-quint";

export interface LazyEarthProps extends Pick<
  EarthSceneProps,
  "selectedId" | "stationId" | "groundTrackId" | "handleRef"
> {
  preset: EarthPreset;
  interactive?: boolean;
  hotspots?: readonly Hotspot[];
  onHotspot?: (id: string) => void;
  /**
   * Keep the poster on phones (touch-first, narrow): for a purely decorative
   * scene the live render is not worth its main-thread cost there.
   */
  posterOnPhones?: boolean;
  /** True once the live scene is on screen; false while (or once again) showing the poster. */
  onLiveChange?: (live: boolean) => void;
  className?: string;
}

interface BoundaryProps {
  onError: (error: unknown) => void;
  children: ReactNode;
}

/** A failed chunk or texture load must never take the page down: keep the poster. */
class SceneErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.onError(error);
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Viewport tracking with hysteresis. `near` (within 200px) mounts the scene and
 * drives `active`; the scene is only unmounted once the element is beyond the
 * wider exit margin, so scrolling around the edge does not thrash WebGL contexts.
 * Hero and Explorer sit far apart, so at most one canvas exists at a time.
 */
function useViewportPresence(target: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [near, setNear] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState !== "hidden",
  );

  useEffect(() => {
    const element = target.current;
    if (!enabled || !element) return;
    const enter = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        setNear(intersecting);
        if (intersecting) setMounted(true);
      },
      { rootMargin: NEAR_VIEWPORT_MARGIN },
    );
    const exit = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) setMounted(false);
      },
      { rootMargin: EXIT_VIEWPORT_MARGIN },
    );
    enter.observe(element);
    exit.observe(element);
    return () => {
      enter.disconnect();
      exit.disconnect();
    };
  }, [target, enabled]);

  useEffect(() => {
    const onChange = () => setPageVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  return { near, mounted, pageVisible };
}

interface StageProps extends Omit<LazyEarthProps, "className"> {
  active: boolean;
  onFail: (error: unknown) => void;
}

/** Poster underneath, canvas on top; the poster fades out once the first frame is on screen. */
function SceneStage({ preset, active, onFail, onLiveChange, ...sceneProps }: StageProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready || !onLiveChange) return;
    onLiveChange(true);
    return () => onLiveChange(false);
  }, [ready, onLiveChange]);
  const handleReady = useCallback(() => setReady(true), []);
  const handleContextLost = useCallback(() => onFail(new Error("WebGL context lost")), [onFail]);

  return (
    <>
      <div className={cn("absolute inset-0", FADE, ready ? "opacity-0" : "opacity-100")}>
        <EarthPoster preset={preset} />
      </div>
      <SceneErrorBoundary onError={onFail}>
        <Suspense fallback={null}>
          <div className={cn("absolute inset-0", FADE, ready ? "opacity-100" : "opacity-0")}>
            <EarthScene
              preset={preset}
              active={active}
              onReady={handleReady}
              onContextLost={handleContextLost}
              {...sceneProps}
            />
          </div>
        </Suspense>
      </SceneErrorBoundary>
    </>
  );
}

/**
 * Earth for the hero and the Orbit Explorer. Paints the poster immediately; once
 * the page has loaded and gone idle, on a capable device (no reduced motion, WebGL2, enough cores, no Save-Data) it
 * imports the R3F scene once the element is within 200px of the viewport and
 * crossfades to it, and unmounts it again (freeing the WebGL context) once the
 * element is well out of view. Any failure (chunk, textures, lost context) reverts to the
 * poster. Offscreen or in a hidden tab the scene renders on demand only.
 */
export function LazyEarth({
  preset,
  className,
  posterOnPhones = false,
  ...sceneProps
}: LazyEarthProps) {
  const reducedMotion = useReducedMotion();
  // Decided once, after load and on idle: the poster owns first paint, and the
  // WebGL2 probe (it creates and releases a context) stays off the critical path.
  const [capable, setCapable] = useState(false);
  useEffect(() => {
    if (reducedMotion) return;
    return whenIdleAfterLoad(() => setCapable(!(posterOnPhones && isPhone()) && canRender3D()));
  }, [reducedMotion, posterOnPhones]);
  const [failed, setFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const enabled = capable && !reducedMotion && !failed;
  const { near, mounted, pageVisible } = useViewportPresence(containerRef, enabled);
  // Remounting re-runs the poster-to-canvas crossfade. Unmounting happens offscreen
  // (beyond the exit margin), so swapping back to the poster needs no fade.
  const mountScene = enabled && mounted;

  const handleFail = useCallback((error: unknown) => {
    console.warn("Earth scene unavailable, showing the poster instead.", error);
    setFailed(true);
  }, []);

  return (
    // The hero Earth is decoration (the headline carries the meaning).
    <div
      ref={containerRef}
      className={cn("overflow-hidden", className)}
      aria-hidden={preset === "hero" ? true : undefined}
    >
      <div className="relative size-full">
        {mountScene ? (
          <SceneStage
            preset={preset}
            active={near && pageVisible}
            onFail={handleFail}
            {...sceneProps}
          />
        ) : (
          <div className="absolute inset-0">
            <EarthPoster preset={preset} />
          </div>
        )}
      </div>
    </div>
  );
}
