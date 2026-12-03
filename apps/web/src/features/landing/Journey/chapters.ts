/**
 * Journey copy: launch, orbit, station, return. Same voice as the rest of the
 * landing page (see ../content.ts): restrained, factual, no exclamation marks.
 * Figures agree with the hero (408 km, 7.66 km/s, sixteen sunrises).
 */

export type ChapterId = "launch" | "orbit" | "station" | "return";

export interface ChapterStat {
  readonly value: string;
  readonly label: string;
}

export interface Chapter {
  readonly id: ChapterId;
  /** Two-digit chapter number, shown as the large numeral. */
  readonly index: "01" | "02" | "03" | "04";
  /** Short name for the progress rail and the eyebrow. */
  readonly name: string;
  readonly title: string;
  readonly line: string;
  readonly stat: ChapterStat;
}

export interface JourneyContent {
  readonly title: string;
  /** Opening sentence above the stacked chapters (mobile, reduced motion). */
  readonly intro: string;
  /** Accessible name of the progress rail. */
  readonly railLabel: string;
}

export const JOURNEY: JourneyContent = {
  title: "The journey",
  intro: "From a launch pad at dawn to a calm sea at sunrise, in seven nights.",
  railLabel: "Journey chapters",
};

export const CHAPTERS: readonly Chapter[] = [
  {
    id: "launch",
    index: "01",
    name: "Launch",
    title: "Lift-off at first light",
    line: "The engines wake before sunrise. A steady three g settles you into your seat as the sky turns from blue to black.",
    stat: { value: "8 min 40 s", label: "From the pad to orbit" },
  },
  {
    id: "orbit",
    index: "02",
    name: "Orbit",
    title: "Ninety-two minutes around the world",
    line: "Weightless above the air, you watch oceans, deserts and the thin blue line of the atmosphere slide past the window.",
    stat: { value: "27,600 km/h", label: "Orbital velocity" },
  },
  {
    id: "station",
    index: "03",
    name: "Station",
    title: "Seven nights, 408 km up",
    line: "A private cabin with its own window to the planet, a chef's table and a quiet observatory facing the dawn.",
    stat: { value: "16 sunrises", label: "Every day aboard" },
  },
  {
    id: "return",
    index: "04",
    name: "Return",
    title: "Home through the dawn",
    line: "A long amber descent through the upper air, three parachutes opening in turn, and the recovery boats already waiting.",
    stat: { value: "Off Baja California", label: "Splashdown" },
  },
];

/** Id of a chapter's h3, for `aria-labelledby`. */
export function chapterTitleId(chapter: Chapter): string {
  return `journey-${chapter.id}-title`;
}
