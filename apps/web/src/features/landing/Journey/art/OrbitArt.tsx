import { INK, Layer, Starfield } from "./primitives";

/** A 1200 x 1200 still of our own Earth scene (explorer preset), globe centred, r ~ 37% of the frame. */
const EARTH_SRC = "/images/journey-orbit.webp";
const EARTH_PX = 1200;
/** The orbit is drawn in an 800-unit square laid exactly over the still. */
const EARTH_SIZE = 800;
const C = EARTH_SIZE / 2;

/* The orbit: an ellipse around the globe, tilted like a 51.6 deg ground track seen obliquely. */
const ORBIT = { rx: 470, ry: 118, tilt: -16 } as const;
const BACK_ARC = `M${C - ORBIT.rx} ${C} A ${ORBIT.rx} ${ORBIT.ry} 0 0 1 ${C + ORBIT.rx} ${C}`;
const FRONT_ARC = `M${C + ORBIT.rx} ${C} A ${ORBIT.rx} ${ORBIT.ry} 0 0 1 ${C - ORBIT.rx} ${C}`;

/** Where the station sits on the front arc (polar angle on the ellipse, before tilt). */
const STATION_ANGLE = (118 * Math.PI) / 180;
const STATION = {
  x: C + ORBIT.rx * Math.cos(STATION_ANGLE),
  y: C + ORBIT.ry * Math.sin(STATION_ANGLE),
} as const;

const ORBIT_SVG_PROPS = {
  viewBox: `0 0 ${EARTH_SIZE} ${EARTH_SIZE}`,
  className: "absolute inset-0 h-full w-full overflow-visible",
  focusable: "false" as const,
};

/**
 * Chapter 02: the whole planet, cool and blue, with the station's orbit drawn
 * around it. The back half of the path passes behind the globe; the front half
 * draws itself as the chapter arrives (`data-draw`, animated by the timeline).
 */
export function OrbitArt() {
  return (
    <>
      <Layer depth={0.15}>
        <defs>
          <radialGradient id="orbit-sky" cx="1180" cy="520" r="900" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#0d1a2e" />
            <stop offset="0.55" stopColor="#080c15" />
            <stop offset="1" stopColor="#06070a" />
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="url(#orbit-sky)" />
        <Starfield seed={29} count={140} tint="#dfe8f5" />
      </Layer>

      <Layer depth={0.45} html>
        {/* Square stage for globe + orbit, anchored right so the copy keeps the dark side. */}
        <div className="absolute top-1/2 left-[58%] aspect-square h-[100%] -translate-x-1/2 -translate-y-1/2 md:left-[36%] md:h-[84%] md:translate-x-0">
          <svg {...ORBIT_SVG_PROPS}>
            <g transform={`rotate(${ORBIT.tilt} ${C} ${C})`}>
              <path
                d={BACK_ARC}
                fill="none"
                stroke="#cfe0f5"
                strokeOpacity="0.22"
                strokeDasharray="2 7"
              />
            </g>
          </svg>
          <img
            src={EARTH_SRC}
            width={EARTH_PX}
            height={EARTH_PX}
            alt=""
            loading="lazy"
            decoding="async"
            className="journey-earth absolute inset-0 h-full w-full"
          />
          <svg {...ORBIT_SVG_PROPS}>
            <defs>
              <linearGradient
                id="orbit-front"
                x1={C + ORBIT.rx}
                y1="0"
                x2={C - ORBIT.rx}
                y2="0"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0" stopColor="#cfe0f5" stopOpacity="0.1" />
                <stop offset="0.5" stopColor="#e4eefa" stopOpacity="0.85" />
                <stop offset="1" stopColor="#cfe0f5" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <g transform={`rotate(${ORBIT.tilt} ${C} ${C})`}>
              <path
                data-draw
                d={FRONT_ARC}
                pathLength={1}
                strokeDasharray="1 1"
                fill="none"
                stroke="url(#orbit-front)"
                strokeWidth="1.1"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={STATION.x} cy={STATION.y} r="9" fill="#e4eefa" opacity="0.18" />
              <circle cx={STATION.x} cy={STATION.y} r="2.4" fill={INK} />
            </g>
          </svg>
        </div>
      </Layer>
    </>
  );
}
