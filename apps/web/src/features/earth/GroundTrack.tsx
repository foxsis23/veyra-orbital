import { Line } from "@react-three/drei";
import { useMemo } from "react";
import { explorerGroundTrack } from "./explorerView";

const TRACK_COLOR = "#e6c992";
const SEGMENTS = 256;

interface GroundTrackProps {
  /** Brighter while the ground track is the selected hotspot. */
  highlighted: boolean;
}

/**
 * The station's ground track: a fine dotted line on the surface under the
 * orbit. Rendered inside the spinning globe frame; the globe hides the far side.
 */
export function GroundTrack({ highlighted }: GroundTrackProps) {
  const points = useMemo(
    () => explorerGroundTrack(SEGMENTS).map(([x, y, z]) => [x, y, z] as [number, number, number]),
    [],
  );
  return (
    <Line
      points={points}
      color={TRACK_COLOR}
      lineWidth={highlighted ? 1.8 : 1.3}
      dashed
      dashSize={0.018}
      gapSize={0.012}
      transparent
      opacity={highlighted ? 0.95 : 0.6}
      depthWrite={false}
      renderOrder={2}
    />
  );
}
