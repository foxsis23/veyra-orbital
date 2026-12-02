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
import { canRender3D } from "../../lib/device";
import { useReducedMotion } from "../../lib/motion";
import { EarthPoster } from "./EarthPoster";
import type { Hotspot } from "./geo";
import { loadEarthScene } from "./loadEarthScene";
import type { EarthPreset } from "./presets";

const EarthScene = lazy(loadEarthScene);

/** Start loading a little before the element scrolls into view. */
const NEAR_VIEWPORT_MARGIN = "200px";

const FADE = "transition-opacity duration-(--duration-base) ease-out-quint";

export interface LazyEarthProps {
  preset: EarthPreset;
  interactive?: boolean;
  hotspots?: readonly Hotspot[];
  onHotspot?: (id: string) => void;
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

/** Tracks whether the element is near the viewport and whether the tab is visible. */
function useVisibility(target: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [near, setNear] = useState(false);
  const [everNear, setEverNear] = useState(false);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState !== "hidden",
  );

  useEffect(() => {
    const element = target.current;
    if (!enabled || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        setNear(intersecting);
        if (intersecting) setEverNear(true);
      },
      { rootMargin: NEAR_VIEWPORT_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [target, enabled]);

  useEffect(() => {
    const onChange = () => setPageVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  return { near, everNear, pageVisible };
}

interface StageProps extends Omit<LazyEarthProps, "className"> {
  active: boolean;
  onFail: (error: unknown) => void;
}

/** Poster underneath, canvas on top; the poster fades out once the first frame is on screen. */
function SceneStage({ preset, active, onFail, ...sceneProps }: StageProps) {
  const [ready, setReady] = useState(false);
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
 * Earth for the hero and the Orbit Explorer. Paints the poster immediately; on
 * a capable device (no reduced motion, WebGL2, enough cores, no Save-Data) it
 * imports the R3F scene once the element is within 200px of the viewport and
 * crossfades to it. Any failure (chunk, textures, lost context) reverts to the
 * poster. Offscreen or in a hidden tab the scene renders on demand only.
 */
export function LazyEarth({ preset, className, ...sceneProps }: LazyEarthProps) {
  const reducedMotion = useReducedMotion();
  // Runs once: canRender3D probes WebGL2 by creating (and releasing) a context.
  const [capable] = useState(canRender3D);
  const [failed, setFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const enabled = capable && !reducedMotion && !failed;
  const { near, everNear, pageVisible } = useVisibility(containerRef, enabled);
  const mountScene = enabled && everNear;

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
