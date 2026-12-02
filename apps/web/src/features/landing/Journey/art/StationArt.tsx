import { Blur, INK, Layer, Starfield } from "./primitives";

const GOLD = "#e6c992";
const HULL = "#0a0b0e";
const SUN = { x: 1010, y: 812 } as const;
const CENTER = { x: 1000, y: 500 } as const;

/** A solar array wing: dark cells with a gold rim where the low sun catches it. */
function SolarWing({ x, y }: { x: number; y: number }) {
  const w = 116;
  const h = 64;
  const cells = wingCells(w);
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={HULL}
        stroke={GOLD}
        strokeOpacity="0.38"
        strokeWidth="1"
      />
      {cells.map((cx) => (
        <line
          key={cx}
          x1={x + cx}
          x2={x + cx}
          y1={y + 2}
          y2={y + h - 2}
          stroke={GOLD}
          strokeOpacity="0.12"
        />
      ))}
      <line x1={x} x2={x + w} y1={y + h / 2} y2={y + h / 2} stroke={GOLD} strokeOpacity="0.12" />
    </g>
  );
}

function wingCells(width: number): number[] {
  return Array.from({ length: Math.floor(width / 14) }, (_, i) => (i + 1) * 14);
}

/** The station in silhouette, rim-lit from below by the sunrise. */
function Station() {
  const { x, y } = CENTER;
  return (
    <g>
      {/* Truss */}
      <rect x={x - 360} y={y - 4} width="720" height="8" fill={HULL} />
      <line x1={x - 360} x2={x + 360} y1={y + 4} y2={y + 4} stroke={GOLD} strokeOpacity="0.55" />
      {/* Four solar wings */}
      <SolarWing x={x - 340} y={y - 82} />
      <SolarWing x={x - 340} y={y + 18} />
      <SolarWing x={x + 224} y={y - 82} />
      <SolarWing x={x + 224} y={y + 18} />
      <line x1={x - 282} x2={x - 282} y1={y - 18} y2={y + 18} stroke={HULL} strokeWidth="4" />
      <line x1={x + 282} x2={x + 282} y1={y - 18} y2={y + 18} stroke={HULL} strokeWidth="4" />
      {/* Habitat modules */}
      <rect
        x={x - 120}
        y={y - 26}
        width="240"
        height="52"
        rx="22"
        fill={HULL}
        stroke={GOLD}
        strokeOpacity="0.32"
      />
      <rect
        x={x - 26}
        y={y - 104}
        width="52"
        height="208"
        rx="20"
        fill={HULL}
        stroke={GOLD}
        strokeOpacity="0.32"
      />
      <line x1={x - 104} x2={x + 104} y1={y + 26} y2={y + 26} stroke={GOLD} strokeOpacity="0.85" />
      <line x1={x - 14} x2={x + 14} y1={y + 104} y2={y + 104} stroke={GOLD} strokeOpacity="0.85" />
      {/* Cabin windows, lit warm from inside */}
      {[-84, -62, 62, 84].map((dx) => (
        <circle key={dx} cx={x + dx} cy={y} r="2.2" fill="#ffe3b0" opacity="0.9" />
      ))}
      {/* Docked capsule */}
      <path
        d={`M${x + 120} ${y - 14} L${x + 168} ${y - 22} L${x + 168} ${y + 22} L${x + 120} ${y + 14} Z`}
        fill={HULL}
        stroke={GOLD}
        strokeOpacity="0.4"
      />
    </g>
  );
}

function octagon(r: number): string {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 8) * (2 * i + 1);
    return `${(CENTER.x + r * Math.cos(a)).toFixed(1)},${(CENTER.y + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/** The cupola: an octagonal window frame between you and the view. */
function WindowFrame() {
  const r = 468;
  return (
    <g fill="none" stroke={INK}>
      <polygon points={octagon(r)} strokeOpacity="0.2" strokeWidth="1.2" />
      <polygon points={octagon(r - 16)} strokeOpacity="0.09" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (Math.PI / 8) * (2 * i + 1);
        return (
          <circle
            key={i}
            cx={CENTER.x + (r - 8) * Math.cos(a)}
            cy={CENTER.y + (r - 8) * Math.sin(a)}
            r="2.2"
            fill={INK}
            fillOpacity="0.28"
            stroke="none"
          />
        );
      })}
    </g>
  );
}

/** Chapter 03: the station against a gold sunrise on the limb, seen from the cupola. */
export function StationArt() {
  return (
    <>
      <Layer depth={0.15}>
        <defs>
          <linearGradient
            id="station-sky"
            x1="0"
            y1="0"
            x2="0"
            y2="1000"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#06070a" />
            <stop offset="0.75" stopColor="#0d0d10" />
            <stop offset="1" stopColor="#141210" />
          </linearGradient>
          <linearGradient
            id="station-earth"
            x1="0"
            y1="800"
            x2="0"
            y2="1000"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#101a2c" />
            <stop offset="1" stopColor="#05070b" />
          </linearGradient>
          <radialGradient
            id="station-sun"
            cx={SUN.x}
            cy={SUN.y}
            r="720"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor={GOLD} stopOpacity="0.62" />
            <stop offset="0.3" stopColor="#c98f4a" stopOpacity="0.2" />
            <stop offset="1" stopColor="#c98f4a" stopOpacity="0" />
          </radialGradient>
          <Blur id="station-soft" amount={6} />
          <Blur id="station-wide" amount={18} />
        </defs>
        <rect width="1600" height="1000" fill="url(#station-sky)" />
        <Starfield seed={47} count={70} maxY={640} />
        <rect width="1600" height="1000" fill="url(#station-sun)" />
        <circle cx={SUN.x} cy="2320" r="1510" fill="url(#station-earth)" />
        <circle
          cx={SUN.x}
          cy="2320"
          r="1510"
          fill="none"
          stroke="#9fb8d8"
          strokeOpacity="0.35"
          strokeWidth="10"
          filter="url(#station-wide)"
        />
        <circle
          cx={SUN.x}
          cy="2320"
          r="1510"
          fill="none"
          stroke="#c8d8ea"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        <ellipse
          cx={SUN.x}
          cy={SUN.y}
          rx="520"
          ry="7"
          fill="#fff0d0"
          opacity="0.75"
          filter="url(#station-soft)"
        />
        <ellipse cx={SUN.x} cy={SUN.y} rx="110" ry="8" fill="#fff6e4" filter="url(#station-soft)" />
      </Layer>

      <Layer depth={0.5}>
        <Station />
      </Layer>

      <Layer depth={1}>
        <WindowFrame />
      </Layer>
    </>
  );
}
