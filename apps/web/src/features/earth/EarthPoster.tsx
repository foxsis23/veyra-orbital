import { cn } from "../../lib/cn";
import type { EarthPreset } from "./presets";

/** Rendered from the actual scene (see scripts/capture-earth-posters.mjs). */
const POSTERS: Readonly<
  Record<EarthPreset, { src: string; width: number; height: number; alt: string }>
> = {
  // Decorative: the hero headline carries the meaning.
  hero: { src: "/images/earth-poster-hero.webp", width: 1600, height: 900, alt: "" },
  explorer: {
    src: "/images/earth-poster-explorer.webp",
    width: 1600,
    height: 1600,
    alt: "Earth from orbit: the sunlit side under drifting cloud, city lights glowing along the night side, and the station on its inclined orbit.",
  },
};

interface EarthPosterProps {
  preset: EarthPreset;
  className?: string;
}

/** Static still of the Earth scene: first paint, reduced motion and low-power fallback. */
export function EarthPoster({ preset, className }: EarthPosterProps) {
  const poster = POSTERS[preset];
  const hero = preset === "hero";
  return (
    <img
      src={poster.src}
      width={poster.width}
      height={poster.height}
      alt={poster.alt}
      decoding="async"
      // The hero still is the likely LCP element; the explorer sits far below the fold.
      loading={hero ? "eager" : "lazy"}
      fetchPriority={hero ? "high" : "auto"}
      draggable={false}
      className={cn(
        "pointer-events-none size-full select-none",
        hero ? "object-cover object-bottom" : "object-contain",
        className,
      )}
    />
  );
}
