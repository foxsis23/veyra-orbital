import { Blur, INK, Layer, Starfield } from "./primitives";

const HORIZON = 800;
const PAD_X = 1060;
/** The vehicle, high and small, at the head of its trail. */
const CRAFT = { x: 1158, y: 118 } as const;
const TRAIL = `M${PAD_X} ${HORIZON - 6} C ${PAD_X + 8} 560, ${PAD_X + 34} 320, ${CRAFT.x} ${CRAFT.y}`;

/** Launch tower in silhouette against the plume, its plume-side edge catching the light. */
function Tower() {
  const left = PAD_X - 76;
  const right = left + 24;
  const top = 596;
  const rungs = Array.from({ length: 8 }, (_, i) => top + i * 25.5);
  const dark = "#060504";
  return (
    <g fill="none">
      <g stroke={dark} strokeWidth={3}>
        <line x1={left} x2={left} y1={top} y2={HORIZON} />
        <line x1={right} x2={right} y1={top} y2={HORIZON} />
        {rungs.map((y, i) => (
          <line key={y} x1={i % 2 ? left : right} x2={i % 2 ? right : left} y1={y} y2={y + 25.5} />
        ))}
        <line x1={left + 12} x2={left + 12} y1={top} y2={536} strokeWidth={2} />
        <line x1={right} x2={PAD_X - 20} y1={648} y2={648} strokeWidth={4} />
      </g>
      <rect x={left - 6} y={top - 4} width={36} height={8} fill={dark} />
      {/* Rim light from the plume on the right-hand edges. */}
      <g stroke="#f7c98f" strokeOpacity={0.55} strokeWidth={1}>
        <line x1={right + 1.5} x2={right + 1.5} y1={top} y2={HORIZON} />
        <line x1={right} x2={PAD_X - 20} y1={646} y2={646} strokeOpacity={0.4} />
      </g>
    </g>
  );
}

/** Chapter 01: a warm plume climbing from the horizon into a black sky. */
export function LaunchArt() {
  return (
    <>
      <Layer depth={0}>
        <Starfield seed={11} count={90} maxY={480} />
      </Layer>
      <Layer depth={0.35}>
        <defs>
          <linearGradient
            id="launch-sky"
            x1="0"
            y1="0"
            x2="0"
            y2={HORIZON}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#06070a" />
            <stop offset="0.5" stopColor="#0d0b0b" />
            <stop offset="0.82" stopColor="#2e170e" />
            <stop offset="1" stopColor="#6e3b1d" />
          </linearGradient>
          <radialGradient
            id="launch-glow"
            cx={PAD_X}
            cy={HORIZON}
            r="620"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#f6b46a" stopOpacity="0.5" />
            <stop offset="0.35" stopColor="#c9773a" stopOpacity="0.16" />
            <stop offset="1" stopColor="#c9773a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height={HORIZON} fill="url(#launch-sky)" />
        <rect y={HORIZON} width="1600" height="200" fill="#0a0807" />
        <rect width="1600" height="1000" fill="url(#launch-glow)" />
        <line x1="0" x2="1600" y1={HORIZON} y2={HORIZON} stroke={INK} strokeOpacity="0.22" />
        <Tower />
      </Layer>

      <Layer depth={0.35}>
        <defs>
          <Blur id="launch-soft" amount={8} />
          <Blur id="launch-wide" amount={22} />
          <radialGradient id="launch-plume" cx="0.5" cy="0.92" r="0.75">
            <stop offset="0" stopColor="#fff6e6" />
            <stop offset="0.22" stopColor="#ffd59a" stopOpacity="0.65" />
            <stop offset="0.6" stopColor="#e59a55" stopOpacity="0.14" />
            <stop offset="1" stopColor="#e59a55" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="launch-trail"
            x1="0"
            y1={HORIZON}
            x2="0"
            y2={CRAFT.y}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#fff0d6" stopOpacity="0.95" />
            <stop offset="0.55" stopColor="#f3b878" stopOpacity="0.45" />
            <stop offset="1" stopColor="#f3b878" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {/* Ground haze along the horizon. */}
        <ellipse
          cx={PAD_X}
          cy={HORIZON}
          rx="900"
          ry="70"
          fill="#f0a560"
          opacity="0.16"
          filter="url(#launch-wide)"
        />
        <ellipse
          cx={PAD_X}
          cy={HORIZON - 250}
          rx="52"
          ry="290"
          fill="url(#launch-plume)"
          filter="url(#launch-soft)"
        />
        <path
          d={TRAIL}
          stroke="#f6c58a"
          strokeWidth="26"
          fill="none"
          opacity="0.16"
          filter="url(#launch-wide)"
        />
        <path
          d={TRAIL}
          stroke="url(#launch-trail)"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse
          cx={PAD_X}
          cy={HORIZON - 4}
          rx="210"
          ry="6"
          fill="#fff1d6"
          opacity="0.7"
          filter="url(#launch-soft)"
        />
        <circle
          cx={CRAFT.x}
          cy={CRAFT.y}
          r="16"
          fill="#ffd9a6"
          opacity="0.35"
          filter="url(#launch-soft)"
        />
        <circle cx={CRAFT.x} cy={CRAFT.y} r="2.6" fill="#fffaf0" />
      </Layer>
    </>
  );
}
