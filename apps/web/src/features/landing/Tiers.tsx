import { Button } from "../../components/ui/Button";
import { FadeIn } from "../../components/ui/FadeIn";
import { cn } from "../../lib/cn";
import { formatPrice } from "../../lib/format";
import { STATION, TIERS, type Cabin, type Tier } from "./content";
import { SectionIntro } from "./SectionIntro";

const TITLE_ID = "tiers-title";

/** The cabin a tier sells: its name and price are read from here, never copied. */
function cabinFor(tier: Tier): Cabin {
  const cabin = STATION.cabins.find((item) => item.slug === tier.slug);
  if (!cabin) throw new Error(`No cabin for tier "${tier.slug}" in STATION.cabins`);
  return cabin;
}

function reserveHref(tier: Tier): string {
  return `/reserve?tier=${tier.slug}`;
}

/*
 * Five rows per tier, shared across the three columns from lg up (subgrid), so
 * names, prices, the "plus" line, the lists and the buttons sit on common lines.
 * Between md and lg each tier is a two-column card: summary, price and button on
 * the left, inclusions on the right (their wrapper dissolves at lg: `contents`).
 */
const ROW = {
  head: "md:col-start-1 md:row-start-1 lg:row-start-auto",
  price: "md:col-start-1 md:row-start-2 lg:row-start-auto",
  inclusions: "md:col-start-2 md:row-start-1 md:row-span-3 lg:contents",
  cta: "md:col-start-1 md:row-start-3 md:self-end lg:row-start-auto",
} as const;

function TierHead({ tier, cabin, featured }: { tier: Tier; cabin: Cabin; featured: boolean }) {
  return (
    <div className={ROW.head}>
      <p className="eyebrow flex min-h-[1.5em] items-center justify-between gap-xs text-[0.6875rem] text-ink-faint">
        <span>{cabin.kind}</span>
        {featured && <span className="text-sunrise">{TIERS.featuredLabel}</span>}
      </p>
      <h3 id={`tier-${tier.slug}-title`} className="display-type mt-s text-step-4 text-ink">
        {cabin.name}
      </h3>
      <p className="mt-xs max-w-[22rem] text-step-0 leading-body text-ink-muted">{tier.tagline}</p>
    </div>
  );
}

function TierPrice({ cabin }: { cabin: Cabin }) {
  return (
    <p className={cn("mt-m flex flex-col gap-2xs border-t border-line pt-s lg:mt-0", ROW.price)}>
      <span className="eyebrow text-[0.6875rem] text-ink-faint">{TIERS.labels.priceFrom}</span>
      <span className="display-type-sm text-step-2 text-ink tabular-nums">
        {formatPrice(cabin.priceFromUsd)}
      </span>
    </p>
  );
}

function TierInclusions({ tier }: { tier: Tier }) {
  return (
    <div className={cn("mt-l md:mt-0", ROW.inclusions)}>
      {tier.inherits ? (
        <p className="text-step--1 text-ink">{tier.inherits}</p>
      ) : (
        <p className="eyebrow text-[0.6875rem] text-ink-faint lg:self-center">
          {TIERS.labels.included}
        </p>
      )}
      <ul className="mt-s flex flex-col gap-xs text-step--1 leading-body text-ink-muted lg:mt-0">
        {tier.inclusions.map((item) => (
          <li key={item} className="flex gap-xs">
            <span aria-hidden="true" className="mt-[0.8em] h-px w-3 shrink-0 bg-line-strong" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TierColumn({ tier }: { tier: Tier }) {
  const cabin = cabinFor(tier);
  const featured = tier.slug === TIERS.featured;
  return (
    <article
      aria-labelledby={`tier-${tier.slug}-title`}
      className={cn(
        "relative border-t border-line py-l md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-x-xl",
        "lg:row-span-5 lg:grid-cols-1 lg:grid-rows-subgrid lg:gap-y-m lg:border-t-0 lg:border-l lg:px-m lg:pt-l lg:pb-l lg:first:border-l-0",
        featured && "bg-space-raised/70 px-s md:px-m lg:border-l-transparent",
      )}
    >
      {featured && (
        <span aria-hidden="true" className="absolute inset-x-0 -top-px h-px bg-sunrise-dim" />
      )}
      <TierHead tier={tier} cabin={cabin} featured={featured} />
      <TierPrice cabin={cabin} />
      <TierInclusions tier={tier} />
      <div className={cn("mt-l md:mt-m lg:mt-s", ROW.cta)}>
        <Button
          to={reserveHref(tier)}
          variant={featured ? "primary" : "ghost"}
          arrow
          className="w-full sm:w-auto"
        >
          {TIERS.labels.reserve(cabin.name)}
        </Button>
      </div>
    </article>
  );
}

/** Mission tiers (spec 7.4 item 5): the three cabin classes as what the week includes. */
export function Tiers() {
  return (
    <section id="tiers" aria-labelledby={TITLE_ID} className="py-section">
      <div className="container-page">
        <SectionIntro
          titleId={TITLE_ID}
          title={TIERS.title}
          headline={TIERS.headline}
          intro={TIERS.intro}
        />
        <FadeIn className="mt-2xl md:mt-3xl">
          <div className="grid gap-y-s lg:grid-cols-3 lg:grid-rows-[repeat(5,auto)] lg:gap-y-0 lg:border-y lg:border-line">
            {TIERS.items.map((tier) => (
              <TierColumn key={tier.slug} tier={tier} />
            ))}
          </div>
          <p className="mt-m text-step--1 text-ink-faint">{TIERS.note}</p>
        </FadeIn>
      </div>
    </section>
  );
}
