import type { CabinSlug } from "@veyra/shared";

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

/* ---------- The station (spec 7.4 item 3) ---------- */

/** A rendered still: explicit dimensions reserve its space before it loads. */
export interface Still {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
}

/** How the cabin's window is drawn over its view: porthole, panorama, cupola. */
export type CabinWindow = "porthole" | "panorama" | "cupola";

export interface Cabin {
  readonly slug: CabinSlug;
  readonly name: string;
  /** Short descriptor under the name, e.g. "The berth". */
  readonly kind: string;
  readonly size: string;
  /** One line about the window and what it faces. */
  readonly view: string;
  readonly details: readonly string[];
  /** Starting price per cabin, whole US dollars. */
  readonly priceFromUsd: number;
  readonly window: CabinWindow;
  readonly image: Still;
}

export interface OrbitView {
  readonly id: string;
  readonly title: string;
  /** Where and when, set small under the title. */
  readonly caption: string;
  readonly image: Still;
}

export interface Experience {
  readonly id: string;
  readonly title: string;
  readonly description: string;
}

export interface StationContent {
  readonly title: string;
  readonly headline: { readonly text: string; readonly lines: readonly string[] };
  readonly intro: string;
  readonly cabins: readonly Cabin[];
  readonly labels: {
    readonly size: string;
    readonly priceFrom: string;
    readonly reserve: (cabinName: string) => string;
  };
  readonly views: {
    readonly label: string;
    readonly title: string;
    readonly hint: string;
    readonly items: readonly OrbitView[];
  };
  readonly experiences: {
    readonly label: string;
    readonly title: string;
    readonly intro: string;
    readonly items: readonly Experience[];
  };
}

export const STATION: StationContent = {
  title: "The station",
  headline: {
    text: "Every cabin turns towards the Earth.",
    lines: ["Every cabin turns", "towards the Earth."],
  },
  intro:
    "Three cabin classes, all private, all quiet, each built around its window. Up to two guests share a cabin; the planet is the first thing you see when you wake.",
  cabins: [
    {
      slug: "ascent",
      name: "Ascent",
      kind: "The berth",
      size: "9 m²",
      view: "One window, low on the Earth-facing wall.",
      details: [
        "Fold-away sleep pod with a blackout shade",
        "Private washroom module",
        "A seat in the shared observation lounge",
      ],
      priceFromUsd: 1_250_000,
      window: "porthole",
      image: {
        src: "/images/station-cabin-ascent.webp",
        width: 800,
        height: 1000,
        alt: "A soft sheen of late sunlight on the Atlantic near the Cape Verde islands, the blue limb of the Earth above.",
      },
    },
    {
      slug: "orbit",
      name: "Orbit",
      kind: "The suite",
      size: "16 m²",
      view: "A panoramic window, 2.4 m wide, on the Earth-facing ring.",
      details: [
        "Separate sleeping and living areas",
        "Water-mist shower in a private washroom",
        "Dinner served in the suite on request",
      ],
      priceFromUsd: 2_400_000,
      window: "panorama",
      image: {
        src: "/images/station-cabin-orbit.webp",
        width: 1600,
        height: 900,
        alt: "Italy, Sicily and the Adriatic in daylight, the curve of the Earth across the top of the frame.",
      },
    },
    {
      slug: "zenith",
      name: "Zenith",
      kind: "The crown module",
      size: "28 m²",
      view: "Two levels and a private cupola, facing straight down at the planet.",
      details: [
        "A lounge below, sleeping quarters above",
        "Seven-window cupola for two",
        "Private dining and a dedicated crew host",
      ],
      priceFromUsd: 4_800_000,
      window: "cupola",
      image: {
        src: "/images/station-cabin-zenith.webp",
        width: 1200,
        height: 1200,
        alt: "The Tibetan Plateau ringed by the snow line of the Himalaya, India and the Bay of Bengal below, the curve of the Earth beyond.",
      },
    },
  ],
  labels: {
    size: "Cabin",
    priceFrom: "From",
    reserve: (cabinName) => `Reserve ${cabinName}`,
  },
  views: {
    label: "Views from orbit",
    title: "What the window holds",
    hint: "Swipe",
    items: [
      {
        id: "aurora",
        title: "Aurora",
        caption: "Norwegian Sea, night pass",
        image: {
          src: "/images/station-view-aurora.webp",
          width: 800,
          height: 1000,
          alt: "Green aurora curtains along the night-side limb of the Earth, with a few city lights below.",
        },
      },
      {
        id: "sunrise",
        title: "Sunrise",
        caption: "Central Pacific, dawn line",
        image: {
          src: "/images/station-view-sunrise.webp",
          width: 800,
          height: 1000,
          alt: "The sun about to clear the Earth's limb, a band of gold over the dark curve of the planet.",
        },
      },
      {
        id: "ocean",
        title: "Shallow seas",
        caption: "Bahamas banks, midday",
        image: {
          src: "/images/station-view-ocean.webp",
          width: 800,
          height: 1000,
          alt: "Turquoise shallows of the Bahamas and Cuba's coast in deep blue water, clouds near the horizon.",
        },
      },
      {
        id: "cities",
        title: "City lights",
        caption: "The Nile at night",
        image: {
          src: "/images/station-view-cities.webp",
          width: 800,
          height: 1000,
          alt: "The lights of the Nile valley and delta, a thin gold thread across the dark desert.",
        },
      },
    ],
  },
  experiences: {
    label: "Aboard",
    title: "How the days are spent",
    intro:
      "Nothing is scheduled that you would rather skip. These are the hours guests ask for most.",
    items: [
      {
        id: "chefs-table",
        title: "Chef's table at sunrise",
        description:
          "A tasting menu timed to the orbit: the first course arrives as the sun clears the limb, the last as it sets forty-five minutes later.",
      },
      {
        id: "spacewalk",
        title: "Spacewalk observation",
        description:
          "Watch the crew work outside the hull from the airlock gallery, with their voices on your headset.",
      },
      {
        id: "zero-g-studio",
        title: "Zero-g studio",
        description:
          "Guided movement sessions in the largest open volume aboard. Stretching without a floor, then stillness.",
      },
      {
        id: "cupola-hour",
        title: "Cupola hour",
        description:
          "Ninety minutes in the cupola, alone or for two: one full orbit, day and night, with a host naming what passes below.",
      },
      {
        id: "spa",
        title: "Earth-facing spa",
        description:
          "Water-mist treatments and warm compresses in a cabin with the planet beneath the table.",
      },
      {
        id: "astronomy",
        title: "Night-pass astronomy",
        description:
          "On the dark side, the station dims its lights. Stars without atmosphere, read with the on-board astronomer.",
      },
    ],
  },
};

/* ---------- Mission tiers (spec 7.4 item 5) ---------- */

/**
 * A tier is a cabin class. Name and price live on the cabin (STATION.cabins);
 * a tier only adds what the week includes, so the two can never disagree.
 */
export interface Tier {
  readonly slug: CabinSlug;
  readonly tagline: string;
  /** "Everything in <lower tier>, plus", for every tier above the first. */
  readonly inherits?: string;
  readonly inclusions: readonly string[];
}

export interface TiersContent {
  readonly title: string;
  readonly headline: { readonly text: string; readonly lines: readonly string[] };
  readonly intro: string;
  /** Quiet marker on the featured (middle) tier. */
  readonly featuredLabel: string;
  readonly featured: CabinSlug;
  readonly labels: {
    readonly priceFrom: string;
    readonly included: string;
    readonly reserve: (tierName: string) => string;
  };
  readonly note: string;
  readonly items: readonly Tier[];
}

export const TIERS: TiersContent = {
  title: "Mission tiers",
  headline: {
    text: "One mission. Three ways to spend it.",
    lines: ["One mission.", "Three ways to spend it."],
  },
  intro:
    "Every guest flies the same seven-night mission with the same crew. What changes is the room, the window, and how much of the day is yours alone.",
  featuredLabel: "Most chosen",
  featured: "orbit",
  labels: {
    priceFrom: "From",
    included: "Included",
    reserve: (tierName) => `Reserve ${tierName}`,
  },
  note: "Prices per cabin, up to two guests. Nothing is charged at reservation.",
  items: [
    {
      slug: "ascent",
      tagline: "The full week in orbit, in a private berth.",
      inclusions: [
        "Seven nights aboard, 112 orbits of the Earth",
        "Private berth with an Earth-facing window",
        "Six weeks of preparation, ten days of it with the crew",
        "Launch, docking and return on a crewed capsule",
        "All meals aboard, prepared by the station chef",
        "Open hours in the shared observation lounge",
        "Flight surgeon on call from training to recovery",
      ],
    },
    {
      slug: "orbit",
      tagline: "A suite with a window the width of the room.",
      inherits: "Everything in Ascent, plus",
      inclusions: [
        "Separate sleeping and living areas, 16 m²",
        "A 2.4 m panoramic window on the Earth-facing ring",
        "Water-mist shower in a private washroom",
        "Dinner served in the suite on request",
        "A reserved cupola hour every day",
        "First choice of departure date",
      ],
    },
    {
      slug: "zenith",
      tagline: "The crown module, and the planet directly below.",
      inherits: "Everything in Orbit, plus",
      inclusions: [
        "Two levels across 28 m²",
        "A private seven-window cupola for two",
        "A dedicated crew host for the whole stay",
        "Private dining, the menu planned with you before launch",
        "A seat in the airlock gallery for every spacewalk",
        "A recovery residence for the week after splashdown",
      ],
    },
  ],
};

/* ---------- FAQ (spec 7.4 item 6) ---------- */

export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export interface FaqContent {
  readonly title: string;
  readonly headline: string;
  readonly intro: string;
  readonly items: readonly FaqItem[];
}

export const FAQ: FaqContent = {
  title: "Questions",
  headline: "Before you go.",
  intro: "What guests ask most before they reserve, answered plainly.",
  items: [
    {
      id: "training",
      question: "Do I need astronaut training?",
      answer:
        "Not an astronaut's, but yes. Preparation runs for six weeks before launch: reading and a weekly fitness check-in at home, then ten days with the crew at the training centre. You ride the centrifuge to feel launch loads, rehearse emergencies in a full-scale capsule, and learn to eat, wash and sleep without gravity.",
    },
    {
      id: "health",
      question: "What are the health requirements?",
      answer:
        "A medical screening with our flight surgeons about four months before departure: cardiology, bloodwork, a balance assessment and a centrifuge test. Many well-managed conditions, such as controlled blood pressure, are assessed case by case rather than ruled out. If you are not cleared to fly, anything you have paid is returned in full.",
    },
    {
      id: "safety",
      question: "How safe is the flight?",
      answer:
        "The capsule carries a launch escape system that is armed from the pad until orbit. Two return vehicles stay docked to the station at all times, so every person aboard has a seat home within the hour. Each flight has a professional commander and flight engineer, and the vehicle completed its full programme of uncrewed and crewed test flights before the first guest flew.",
    },
    {
      id: "packing",
      question: "What should I pack?",
      answer:
        "Very little. Flight clothing, sleepwear, toiletries and soft shoes are provided and fitted during training. Each guest may bring up to 4 kg of personal items: photographs, a book, a small keepsake. Cameras are welcome; the crew checks batteries and mounts before launch.",
    },
    {
      id: "connectivity",
      question: "Can I stay connected on board?",
      answer:
        "Yes. A laser link gives the station continuous broadband for messages and video calls home. Every cabin has a quiet mode that holds everything until you ask for it, and most guests use it more than they expected to.",
    },
    {
      id: "insurance",
      question: "Is insurance included?",
      answer:
        "Every reservation includes accident and medical cover for spaceflight, from the first day of training until thirty days after splashdown. We provide the flight documentation your own insurers and advisers will ask for, and recommend reviewing existing life cover with them.",
    },
    {
      id: "cancellations",
      question: "What if I need to cancel?",
      answer:
        "Nothing is charged when you reserve. A deposit secures your cabin once you are medically cleared, and it is fully refundable until 90 days before launch. If we move or cancel a departure, you choose a new date or a full refund.",
    },
    {
      id: "age",
      question: "Are there age limits?",
      answer:
        "Every guest must be between 18 and 80 years old on the day of departure. Beyond that, the medical screening decides, not the date of birth. Up to two guests share a cabin, and both meet the same requirements.",
    },
  ],
};

/* ---------- Footer (spec 7.4 item 7) ---------- */

export interface FooterLinkGroup {
  readonly title: string;
  readonly links: readonly CtaLink[];
}

export interface FooterContent {
  readonly wordmark: string;
  readonly closing: string;
  readonly cta: CtaLink;
  readonly groups: readonly FooterLinkGroup[];
  readonly legal: string;
  readonly credit: { readonly label: string; readonly href: string };
}

export const FOOTER: FooterContent = {
  wordmark: "Veyra Orbital",
  closing: "The Earth turns beneath the window sixteen times a day. Your seat is waiting.",
  cta: { label: "Reserve a seat", href: "/reserve" },
  groups: [
    {
      title: "The mission",
      links: [
        { label: "The journey", href: "#journey" },
        { label: "The station", href: "#station" },
        { label: "Orbit explorer", href: "#explorer" },
      ],
    },
    {
      title: "Plan",
      links: [
        { label: "Mission tiers", href: "#tiers" },
        { label: "Questions", href: "#faq" },
        { label: "Reserve", href: "/reserve" },
      ],
    },
  ],
  legal: "Veyra Orbital is a fictional company — a design study. © 2026",
  credit: {
    label: "Earth imagery: NASA",
    href: "https://visibleearth.nasa.gov/",
  },
};
