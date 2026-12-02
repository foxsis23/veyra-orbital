import { INK, Layer } from "./primitives";

/** A 1600 x 1000 still of our own station model, back-lit by a sunrise on the limb (R3F capture). */
const STATION_SRC = "/images/journey-station.webp";
const STILL = { width: 1600, height: 1000 } as const;
/** Where the sun is about to break the limb in the still (viewBox units). */
const SUN = { x: 1010, y: 712 } as const;
const CENTER = { x: 1000, y: 500 } as const;

function octagon(r: number): string {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 8) * (2 * i + 1);
    return `${(CENTER.x + r * Math.cos(a)).toFixed(1)},${(CENTER.y + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/** The cupola: an octagonal window frame between you and the view, barely there. */
function WindowFrame() {
  const r = 468;
  return (
    <g fill="none" stroke={INK}>
      <polygon points={octagon(r)} strokeOpacity="0.11" strokeWidth="1.2" />
      <polygon points={octagon(r - 16)} strokeOpacity="0.05" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (Math.PI / 8) * (2 * i + 1);
        return (
          <circle
            key={i}
            cx={CENTER.x + (r - 8) * Math.cos(a)}
            cy={CENTER.y + (r - 8) * Math.sin(a)}
            r="2"
            fill={INK}
            fillOpacity="0.18"
            stroke="none"
          />
        );
      })}
    </g>
  );
}

/** Chapter 03: the station in silhouette as the sun is about to clear the limb, seen from the cupola. */
export function StationArt() {
  return (
    <>
      <Layer depth={0.25} html>
        <img
          src={STATION_SRC}
          width={STILL.width}
          height={STILL.height}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <svg
          viewBox={`0 0 ${STILL.width} ${STILL.height}`}
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
          focusable="false"
        >
          <defs>
            <radialGradient
              id="station-sun"
              cx={SUN.x}
              cy={SUN.y}
              r="520"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#e6c992" stopOpacity="0.32" />
              <stop offset="0.4" stopColor="#c98f4a" stopOpacity="0.08" />
              <stop offset="1" stopColor="#c98f4a" stopOpacity="0" />
            </radialGradient>
            <filter id="station-soft" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          <rect
            width={STILL.width}
            height={STILL.height}
            fill="url(#station-sun)"
            style={{ mixBlendMode: "screen" }}
          />
          <ellipse
            cx={SUN.x}
            cy={SUN.y}
            rx="260"
            ry="3.5"
            fill="#fff1d6"
            opacity="0.7"
            filter="url(#station-soft)"
          />
          <ellipse
            cx={SUN.x}
            cy={SUN.y - 1}
            rx="34"
            ry="6"
            fill="#fffaf0"
            opacity="0.9"
            filter="url(#station-soft)"
          />
        </svg>
      </Layer>

      <Layer depth={1}>
        <WindowFrame />
      </Layer>
    </>
  );
}
