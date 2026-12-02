/**
 * Landing page copy. Every visible string on the landing page lives here, typed,
 * so the voice stays consistent: restrained, confident, sensory. No exclamation
 * marks, no space clichés.
 */

export interface CtaLink {
  readonly label: string;
  /** Route (`/reserve`) or in-page anchor (`#journey`). */
  readonly href: string;
}

export interface HeroDetail {
  readonly label: string;
  readonly value: string;
}

export interface HeroContent {
  readonly eyebrow: string;
  readonly headline: {
    /** The sentence as read aloud and shown under reduced motion. */
    readonly text: string;
    /** How the sentence breaks for the line-by-line reveal. */
    readonly lines: readonly string[];
  };
  readonly lede: string;
  readonly primaryCta: CtaLink;
  readonly secondaryCta: CtaLink;
  /** Accessible name of the mission facts row. */
  readonly detailsLabel: string;
  readonly details: readonly HeroDetail[];
  readonly scrollCue: string;
}

export const HERO: HeroContent = {
  eyebrow: "First departures 2031",
  headline: {
    text: "Seven nights. Sixteen sunrises every day.",
    lines: ["Seven nights.", "Sixteen sunrises", "every day."],
  },
  lede: "A week aboard a private station 408 km above the Earth, where the planet turns beneath your window and no night lasts longer than forty minutes.",
  primaryCta: { label: "Reserve a seat", href: "/reserve" },
  secondaryCta: { label: "Explore the journey", href: "#journey" },
  detailsLabel: "The mission at a glance",
  details: [
    { label: "Altitude", value: "408 km" },
    { label: "Stay", value: "7 nights" },
    { label: "Orbits", value: "112" },
    { label: "Velocity", value: "7.66 km/s" },
  ],
  scrollCue: "Scroll",
};
