import type { ComponentType } from "react";
import { cn } from "../../../../lib/cn";
import type { ChapterId } from "../chapters";
import { LaunchArt } from "./LaunchArt";
import { OrbitArt } from "./OrbitArt";
import { ReturnArt } from "./ReturnArt";
import { StationArt } from "./StationArt";

const ART: Record<ChapterId, ComponentType> = {
  launch: LaunchArt,
  orbit: OrbitArt,
  station: StationArt,
  return: ReturnArt,
};

interface ChapterArtProps {
  id: ChapterId;
  className?: string;
}

/**
 * A chapter's visual: layered, original SVG compositions (plus one still of
 * our own Earth render). Decorative: the chapter copy carries the meaning.
 */
export function ChapterArt({ id, className }: ChapterArtProps) {
  const Art = ART[id];
  return (
    <div
      aria-hidden="true"
      data-journey-art={id}
      className={cn("absolute inset-0 overflow-hidden", className)}
    >
      <Art />
    </div>
  );
}
