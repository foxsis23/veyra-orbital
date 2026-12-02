import { Blur, INK, Layer, Starfield } from "./primitives";

const HORIZON = 800;
const SUN_X = 1130;
/** Where the risers meet the capsule. */
const CAPSULE = { x: 1090, y: 566 } as const;

interface CanopyProps {
  /** Centre of the skirt (the canopy's open bottom edge). */
  cx: number;
  cy: number;
  width: number;
  opacity: number;
}

const GORES = 6;

/** Back-lit canopy colours: a dark silhouette with warm light catching the crown and skirt. */
const CANOPY = { body: "#140e0d", seam: "#2b1c17", rim: "#f2c28c", riser: "#0d0909" } as const;

/**
 * One parachute, silhouetted against the dawn: a filled dome, a scalloped
 * skirt, faint gore seams, and risers converging on the capsule. `opacity`
 * stands in for distance (farther canopies sit deeper in the haze).
 */
function Canopy({ cx, cy, width, opacity }: CanopyProps) {
  const half = width / 2;
  const crown = cy - width * 0.42;
  const skirt = Array.from({ length: GORES + 1 }, (_, i) => cx - half + (i * width) / GORES);
  const scallops = skirt
    .slice(1)
    .map((x) => `Q ${x - width / GORES / 2} ${cy - 9} ${x} ${cy}`)
    .join(" ");
  const dome = `M${cx - half} ${cy} C ${cx - half} ${crown}, ${cx + half} ${crown}, ${cx + half} ${cy}`;
  const apexY = cy - width * 0.315;
  return (
    <g opacity={opacity}>
      {skirt.map((x) => (
        <line
          key={`riser-${x}`}
          x1={x}
          y1={cy}
          x2={CAPSULE.x}
          y2={CAPSULE.y}
          stroke={CANOPY.riser}
          strokeOpacity="0.8"
          strokeWidth="0.9"
        />
      ))}
      <path d={`${dome} Z`} fill={CANOPY.body} />
      <path
        d={`M${cx - half} ${cy} ${scallops}`}
        fill={CANOPY.body}
        stroke={CANOPY.rim}
        strokeOpacity="0.4"
        strokeWidth="0.9"
      />
      {skirt.slice(1, -1).map((x) => (
        <path
          key={`seam-${x}`}
          d={`M${x} ${cy - 6} Q ${cx + (x - cx) * 0.55} ${apexY + 6} ${cx} ${apexY}`}
          fill="none"
          stroke={CANOPY.seam}
          strokeWidth="1"
        />
      ))}
      <path d={dome} fill="none" stroke={CANOPY.rim} strokeOpacity="0.55" strokeWidth="1.1" />
    </g>
  );
}

/** Chapter 04: the amber trail of re-entry fading into a dawn over the Pacific, parachutes open. */
export function ReturnArt() {
  return (
    <>
      <Layer depth={0.15}>
        <defs>
          <linearGradient
            id="return-sky"
            x1="0"
            y1="0"
            x2="0"
            y2={HORIZON}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#07080d" />
            <stop offset="0.42" stopColor="#14131a" />
            <stop offset="0.72" stopColor="#3c2520" />
            <stop offset="0.92" stopColor="#99583a" />
            <stop offset="1" stopColor="#d99a66" />
          </linearGradient>
          <linearGradient
            id="return-sea"
            x1="0"
            y1={HORIZON}
            x2="0"
            y2="1000"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#231a1a" />
            <stop offset="1" stopColor="#08080a" />
          </linearGradient>
          <radialGradient
            id="return-sun"
            cx={SUN_X}
            cy={HORIZON + 10}
            r="640"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#ffd398" stopOpacity="0.62" />
            <stop offset="0.35" stopColor="#e08a4e" stopOpacity="0.2" />
            <stop offset="1" stopColor="#e08a4e" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="return-trail"
            x1="1500"
            y1="40"
            x2="1210"
            y2="310"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#ffb26e" stopOpacity="0" />
            <stop offset="0.7" stopColor="#ffb26e" stopOpacity="0.7" />
            <stop offset="1" stopColor="#fff0d8" stopOpacity="0.95" />
          </linearGradient>
          <Blur id="return-soft" amount={6} />
          <Blur id="return-wide" amount={20} />
        </defs>
        <rect width="1600" height={HORIZON} fill="url(#return-sky)" />
        <rect y={HORIZON} width="1600" height="200" fill="url(#return-sea)" />
        <Starfield seed={83} count={60} maxY={360} />
        <rect width="1600" height="1000" fill="url(#return-sun)" />
        {/* Re-entry, earlier and higher: a fading amber stroke. */}
        <path
          d="M1500 40 Q 1360 150 1210 310"
          stroke="#ff9d55"
          strokeWidth="34"
          fill="none"
          opacity="0.2"
          filter="url(#return-wide)"
        />
        <path
          d="M1500 40 Q 1360 150 1210 310"
          stroke="url(#return-trail)"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        {/* Sun glitter on the sea. */}
        <ellipse
          cx={SUN_X}
          cy={HORIZON + 70}
          rx="34"
          ry="90"
          fill="#ffd9a6"
          opacity="0.35"
          filter="url(#return-soft)"
        />
        <ellipse
          cx={SUN_X}
          cy={HORIZON}
          rx="420"
          ry="5"
          fill="#fff0d8"
          opacity="0.6"
          filter="url(#return-soft)"
        />
        <line x1="0" x2="1600" y1={HORIZON} y2={HORIZON} stroke={INK} strokeOpacity="0.2" />
      </Layer>

      <Layer depth={0.6}>
        <Canopy cx={1004} cy={392} width={128} opacity={0.72} />
        <Canopy cx={1182} cy={386} width={136} opacity={0.76} />
        <Canopy cx={1092} cy={352} width={168} opacity={0.95} />
        <path
          d={`M${CAPSULE.x - 15} ${CAPSULE.y + 4} L${CAPSULE.x + 15} ${CAPSULE.y + 4} L${CAPSULE.x + 24} ${CAPSULE.y + 34} L${CAPSULE.x - 24} ${CAPSULE.y + 34} Z`}
          fill="#0b0909"
          stroke={CANOPY.rim}
          strokeOpacity="0.4"
        />
      </Layer>
    </>
  );
}
