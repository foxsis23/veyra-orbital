import { EXPLORER_PLANE } from "../../earth/explorerView";
import { type Hotspot, VEYRA_SPACEPORT } from "../../earth/geo";
import { orbitPoint, vectorToLatLon } from "../../earth/orbit";
import { EXPLORER_ORBIT } from "../../earth/presets";

/** Orbit Explorer copy and hotspots (spec 7.4 item 4). */

export type ExplorerHotspotId = "spaceport" | "station" | "ground-track" | "splashdown";

export interface ExplorerFact {
  readonly label: string;
  readonly value: string;
}

export interface ExplorerHotspot {
  readonly id: ExplorerHotspotId;
  /** What kind of place it is, e.g. "Launch site". */
  readonly kind: string;
  readonly title: string;
  /** One or two lines. */
  readonly description: string;
  readonly fact: ExplorerFact;
  /** Fixed marker on the globe; null for the station, which marks itself as it flies. */
  readonly location: { readonly lat: number; readonly lon: number } | null;
}

export const STATION_HOTSPOT_ID: ExplorerHotspotId = "station";
export const GROUND_TRACK_HOTSPOT_ID: ExplorerHotspotId = "ground-track";

/** The ground-track marker: on the climb out over the Atlantic, ~20° past the pad. */
const TRACK_MARKER = vectorToLatLon(orbitPoint(EXPLORER_PLANE, EXPLORER_ORBIT.angle + 0.36, 1));

export const EXPLORER_HOTSPOTS: readonly ExplorerHotspot[] = [
  {
    id: "spaceport",
    kind: "Launch site",
    title: "Veyra Spaceport",
    description:
      "Our pad on Florida's Atlantic coast. You lift off before dawn and climb out over the ocean, heading northeast.",
    fact: { label: "Pad to orbit", value: "8 min 40 s" },
    location: VEYRA_SPACEPORT,
  },
  {
    id: "station",
    kind: "In orbit",
    title: "The station",
    description:
      "Circling the planet 408 km up, once every 92 minutes. Select it and the view rides along.",
    fact: { label: "Orbital speed", value: "7.66 km/s" },
    location: null,
  },
  {
    id: "ground-track",
    kind: "Orbit path",
    title: "Ground track",
    description:
      "The line the station traces over the surface. Tilted 51.6° to the equator, it crosses the skies of nine in ten people on Earth.",
    fact: { label: "Inclination", value: "51.6°" },
    location: TRACK_MARKER,
  },
  {
    id: "splashdown",
    kind: "Return",
    title: "Splashdown zone",
    description:
      "You return under three parachutes to the calm Pacific off Baja California. The recovery ship is alongside within the hour.",
    fact: { label: "Entry to splashdown", value: "12 min" },
    location: { lat: 25.1, lon: -114.6 },
  },
];

/** The fixed hotspots as globe markers (the station is its own marker). */
export const EXPLORER_MARKERS: readonly Hotspot[] = EXPLORER_HOTSPOTS.flatMap((hotspot) =>
  hotspot.location ? [{ id: hotspot.id, label: hotspot.title, ...hotspot.location }] : [],
);

export const EXPLORER = {
  label: "Orbit explorer",
  headline: {
    text: "The whole orbit, in your hands.",
    lines: ["The whole orbit,", "in your hands."],
  },
  intro:
    "Turn the Earth and follow the station from the launch pad, along its track, to the Pacific splashdown.",
  listLabel: "Places on the orbit",
  globeLabel: "Interactive globe",
  instructions:
    "Drag to turn the Earth, or focus it and use the arrow keys. Choose a place from the list to fly to it; Escape returns to free orbit.",
  hint: { pointer: "Drag to turn", touch: "Swipe sideways to turn" },
  close: "Close",
  sunrise: {
    label: "Next sunrise aboard",
    inShadow: "Now in the Earth's shadow",
    inSunlight: "Now in sunlight",
  },
} as const;

/** List and card numeral for the hotspot at `index`: 01, 02, ... */
export function numeral(index: number): string {
  return String(index + 1).padStart(2, "0");
}
