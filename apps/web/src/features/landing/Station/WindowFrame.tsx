import type { CabinWindow } from "../content";

interface WindowFrameProps {
  kind: CabinWindow;
  /** The still's pixel size: the frame is drawn in the same units, laid exactly over it. */
  width: number;
  height: number;
}

/** The cabin wall: a dark, slightly warm surface around the glass. */
const WALL = "#0e1015"; // --color-space-raised
const INK = "#ece7de";

/** A rounded rectangle path (clockwise), for the porthole and panorama openings. */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  return [
    `M${x + r} ${y}`,
    `H${x + w - r}`,
    `A${r} ${r} 0 0 1 ${x + w} ${y + r}`,
    `V${y + h - r}`,
    `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}`,
    `H${x + r}`,
    `A${r} ${r} 0 0 1 ${x} ${y + h - r}`,
    `V${y + r}`,
    `A${r} ${r} 0 0 1 ${x + r} ${y}`,
    "Z",
  ].join(" ");
}

function polygon(cx: number, cy: number, r: number, sides: number, rotation: number): string {
  const points = Array.from({ length: sides }, (_, i) => {
    const a = rotation + (2 * Math.PI * i) / sides;
    return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${points.join(" L")} Z`;
}

interface Opening {
  /** The glass outline. */
  glass: string;
  /** Mullions and inner rings, drawn as hairlines. */
  details: string;
}

function porthole(w: number, h: number): Opening {
  const ow = w * 0.8;
  const oh = h * 0.8;
  const x = (w - ow) / 2;
  const y = (h - oh) / 2;
  return { glass: roundedRect(x, y, ow, oh, ow * 0.5), details: "" };
}

function panorama(w: number, h: number): Opening {
  const inset = h * 0.07;
  const ow = w - inset * 2;
  const oh = h - inset * 2;
  // Two slim mullions split the glass into three panes.
  const mullions = [1, 2].map((i) => `M${inset + (ow * i) / 3} ${inset} V${inset + oh}`).join(" ");
  return { glass: roundedRect(inset, inset, ow, oh, h * 0.05), details: mullions };
}

/** Seven windows: a round centre pane ringed by six trapezoids in a hexagon. */
function cupola(w: number, h: number): Opening {
  const cx = w / 2;
  const cy = h / 2;
  const outer = Math.min(w, h) * 0.47;
  const inner = outer * 0.42;
  const rotation = -Math.PI / 2;
  const centre = `M${cx - inner} ${cy} a${inner} ${inner} 0 1 0 ${inner * 2} 0 a${inner} ${inner} 0 1 0 ${-inner * 2} 0`;
  const spokes = Array.from({ length: 6 }, (_, i) => {
    const a = rotation + (Math.PI / 3) * i;
    const x1 = cx + inner * Math.cos(a);
    const y1 = cy + inner * Math.sin(a);
    const x2 = cx + outer * Math.cos(a);
    const y2 = cy + outer * Math.sin(a);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join(" ");
  return { glass: polygon(cx, cy, outer, 6, rotation), details: `${centre} ${spokes}` };
}

const OPENINGS: Record<CabinWindow, (w: number, h: number) => Opening> = {
  porthole,
  panorama,
  cupola,
};

/**
 * The cabin's window drawn over its view, as if seen from inside: the wall
 * around the glass, a faint frame edge, the mullions. Decorative only.
 */
export function WindowFrame({ kind, width, height }: WindowFrameProps) {
  const { glass, details } = OPENINGS[kind](width, height);
  // The wall overshoots the frame a little, so no sliver of the still shows at a sub-pixel edge.
  const bleed = Math.max(width, height) * 0.01;
  const wall = `M${-bleed} ${-bleed} H${width + bleed} V${height + bleed} H${-bleed} Z ${glass}`;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
    >
      <path d={wall} fill={WALL} fillRule="evenodd" />
      <path
        d={glass}
        fill="none"
        stroke={INK}
        strokeOpacity="0.22"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      {details && (
        <path
          d={details}
          fill="none"
          stroke={WALL}
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
