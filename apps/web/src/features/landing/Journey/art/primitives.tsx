import type { ReactNode } from "react";

/** Every chapter is drawn on the same 16:10 canvas; layers crop it with `slice`. */
export const VIEW_W = 1600;
export const VIEW_H = 1000;

/** Warm off-white line-art colour (the ink token). */
export const INK = "#ece7de";

interface LayerProps {
  /**
   * Parallax depth: how far this layer drifts while its chapter is on screen
   * (0 = fixed sky, 1 = nearest line-art). Read by the scroll timeline.
   */
  depth: number;
  children: ReactNode;
  /** Plain-SVG layers by default; pass `html` for raster content. */
  html?: boolean;
}

/**
 * One parallax plane. It bleeds 6% above and below its chapter frame so the
 * drift never uncovers an edge.
 */
export function Layer({ depth, children, html = false }: LayerProps) {
  return (
    <div data-depth={depth} className="absolute inset-x-0 -top-[6%] -bottom-[6%]">
      {html ? (
        children
      ) : (
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
          focusable="false"
        >
          {children}
        </svg>
      )}
    </div>
  );
}

/** Small seeded PRNG (mulberry32): the same sky on every render and in every test. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Star {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly o: number;
}

function makeStars(seed: number, count: number, maxY: number): readonly Star[] {
  const next = random(seed);
  return Array.from({ length: count }, () => {
    const y = next() * maxY;
    // Fewer, dimmer stars towards the horizon glow.
    const fade = 1 - (y / maxY) * 0.75;
    return {
      x: Math.round(next() * VIEW_W),
      y: Math.round(y),
      r: next() < 0.08 ? 1.5 : 0.6 + next() * 0.6,
      o: Number(((0.25 + next() * 0.55) * fade).toFixed(2)),
    };
  });
}

interface StarfieldProps {
  seed: number;
  count: number;
  /** Stars only appear above this y (the sky, not the ground or the glow). */
  maxY?: number;
  tint?: string;
}

export function Starfield({ seed, count, maxY = VIEW_H, tint = INK }: StarfieldProps) {
  const stars = makeStars(seed, count, maxY);
  return (
    <g fill={tint}>
      {stars.map((star, i) => (
        <circle key={i} cx={star.x} cy={star.y} r={star.r} opacity={star.o} />
      ))}
    </g>
  );
}

/** Soft gaussian blur filter, referenced as `url(#<id>)`. */
export function Blur({ id, amount }: { id: string; amount: number }) {
  return (
    <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={amount} />
    </filter>
  );
}
