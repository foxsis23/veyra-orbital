import { cn } from "../../../lib/cn";
import {
  posterGroundTrack,
  projectToPoster,
  stationWorld,
  surfaceWorld,
} from "../../earth/explorerView";
import type { ViewProjection } from "../../earth/orbit";
import { EXPLORER_HOTSPOTS, type ExplorerHotspotId, numeral } from "./hotspots";

/** Marker altitude, as in the live scene: just above the clouds. */
const MARKER_RADIUS = 1.014;
/** Below this the point is too close to the limb (or behind it) to mark. */
const MIN_FACING = 0.05;

interface PosterMarker {
  id: ExplorerHotspotId;
  index: number;
  title: string;
  at: ViewProjection;
}

/** Where each hotspot sits on the still (rendered at t = 0, globe unspun). */
const MARKERS: readonly PosterMarker[] = EXPLORER_HOTSPOTS.map((hotspot, index) => ({
  id: hotspot.id,
  index,
  title: hotspot.title,
  at: projectToPoster(
    hotspot.location
      ? surfaceWorld(hotspot.location.lat, hotspot.location.lon, 0, MARKER_RADIUS)
      : stationWorld(0, 0),
  ),
})).filter((marker) => marker.at.facing > MIN_FACING);

/** The near-side runs of the ground track, as SVG polyline point lists (0-100 units). */
const TRACK_RUNS: readonly string[] = (() => {
  const runs: string[][] = [];
  let current: string[] = [];
  posterGroundTrack(360).forEach((point) => {
    const { x, y, facing } = projectToPoster(point);
    if (facing > 0) {
      current.push(`${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`);
    } else if (current.length > 0) {
      runs.push(current);
      current = [];
    }
  });
  if (current.length > 0) runs.push(current);
  return runs.filter((run) => run.length > 1).map((run) => run.join(" "));
})();

interface PosterMarkersProps {
  selectedId: ExplorerHotspotId | null;
  onSelect: (id: ExplorerHotspotId) => void;
  className?: string;
}

/**
 * The ground track and numbered markers drawn over the static poster, where
 * the live scene would draw them. Pointer convenience only: the hotspot list
 * is the accessible control, so this layer is hidden from assistive tech.
 */
export function PosterMarkers({ selectedId, onSelect, className }: PosterMarkersProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 grid place-items-center", className)}
      style={{ containerType: "size" }}
    >
      {/* Same box as the poster: a centred square, contained (object-contain). */}
      <div className="relative aspect-square" style={{ width: "min(100cqw, 100cqh)" }}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none">
          {TRACK_RUNS.map((points) => (
            <polyline
              key={points}
              points={points}
              stroke="var(--color-sunrise)"
              strokeOpacity={selectedId === "ground-track" ? 0.9 : 0.5}
              strokeWidth="1.1"
              strokeDasharray="2.2 1.6"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
          ))}
        </svg>
        {MARKERS.map((marker) => {
          const selected = marker.id === selectedId;
          return (
            <button
              key={marker.id}
              type="button"
              tabIndex={-1}
              onClick={() => onSelect(marker.id)}
              title={marker.title}
              className="pointer-events-auto absolute grid size-9 -translate-1/2 cursor-pointer place-items-center"
              style={{ left: `${marker.at.x * 100}%`, top: `${marker.at.y * 100}%` }}
            >
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full border font-sans text-[0.625rem] tracking-eyebrow tabular-nums transition-colors duration-(--duration-feedback)",
                  selected
                    ? "border-sunrise bg-sunrise text-space"
                    : "border-sunrise/70 bg-space/60 text-sunrise",
                )}
              >
                {numeral(marker.index)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
