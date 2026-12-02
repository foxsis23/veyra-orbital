import { FadeIn } from "../../../components/ui/FadeIn";
import { RevealText } from "../../../components/ui/RevealText";
import { STATION, type Cabin, type CabinWindow } from "../content";
import { CabinCard } from "./CabinCard";
import { ExperienceList } from "./ExperienceList";
import { ViewsStrip } from "./ViewsStrip";

function cabinByWindow(window: CabinWindow): Cabin {
  const cabin = STATION.cabins.find((item) => item.window === window);
  if (!cabin) throw new Error(`No cabin with a ${window} window in STATION.cabins`);
  return cabin;
}

/**
 * Editorial, not three equal boxes: the berth and the suite sit offset
 * side by side; the crown module spans the row beneath, image beside copy.
 * Source order follows price (ascent, orbit, zenith), as in the reserve flow.
 */
function CabinGrid() {
  const ascent = cabinByWindow("porthole");
  const orbit = cabinByWindow("panorama");
  const zenith = cabinByWindow("cupola");
  return (
    <div className="grid gap-2xl md:grid-cols-12 md:gap-x-m md:gap-y-3xl">
      <FadeIn className="md:col-span-5">
        <CabinCard cabin={ascent} />
      </FadeIn>
      <FadeIn className="md:col-span-6 md:col-start-7 md:mt-3xl" delay={0.1}>
        <CabinCard cabin={orbit} />
      </FadeIn>
      <FadeIn className="md:col-span-12">
        <CabinCard cabin={zenith} layout="feature" />
      </FadeIn>
    </div>
  );
}

function StationHeader() {
  return (
    <header className="grid gap-m md:grid-cols-12 md:items-end md:gap-x-m">
      <div className="md:col-span-8">
        <h2 id="station-title" className="eyebrow flex items-center gap-xs text-ink-muted">
          <span aria-hidden="true" className="h-px w-8 bg-sunrise-dim" />
          {STATION.title}
        </h2>
        <RevealText
          text={STATION.headline.text}
          lines={STATION.headline.lines}
          className="display-type mt-s text-step-5 text-ink"
        />
      </div>
      <FadeIn className="md:col-span-4 md:pb-[0.4em]">
        <p className="max-w-[24rem] text-step-0 leading-body text-ink-muted">{STATION.intro}</p>
      </FadeIn>
    </header>
  );
}

function Experiences() {
  const { experiences } = STATION;
  return (
    <div className="grid gap-l lg:grid-cols-12 lg:gap-x-m">
      {/* Stays in view while the list scrolls past it on wide screens. */}
      <div className="lg:sticky lg:top-[calc(var(--spacing-header)+var(--spacing-m))] lg:col-span-4 lg:self-start">
        <p className="eyebrow text-ink-muted">{experiences.label}</p>
        <RevealText
          as="h3"
          text={experiences.title}
          className="display-type mt-xs text-step-4 text-ink"
        />
        <p className="mt-s max-w-[22rem] text-step-0 leading-body text-ink-muted">
          {experiences.intro}
        </p>
      </div>
      <div className="lg:col-span-7 lg:col-start-6">
        <ExperienceList />
      </div>
    </div>
  );
}

/** The station (spec 7.4 item 3): cabins, views from orbit, experiences aboard. */
export function Station() {
  return (
    <section id="station" aria-labelledby="station-title" className="py-section">
      <div className="container-page">
        <StationHeader />
        <div className="mt-2xl md:mt-3xl">
          <CabinGrid />
        </div>
        <div className="mt-3xl">
          <ViewsStrip />
        </div>
        <div className="mt-3xl">
          <Experiences />
        </div>
      </div>
    </section>
  );
}
