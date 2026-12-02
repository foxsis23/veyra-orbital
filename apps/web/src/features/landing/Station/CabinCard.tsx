import { Button } from "../../../components/ui/Button";
import { cn } from "../../../lib/cn";
import { formatPrice } from "../../reserve/format";
import { STATION, type Cabin } from "../content";
import { WindowFrame } from "./WindowFrame";

interface CabinCardProps {
  cabin: Cabin;
  /** `feature` sets the image beside the copy from `lg` up (the flagship cabin). */
  layout?: "stacked" | "feature";
  className?: string;
}

/** Route that opens the reservation flow with this cabin preselected. */
function reserveHref(cabin: Pick<Cabin, "slug">): string {
  return `/reserve?tier=${cabin.slug}`;
}

function cabinTitleId(cabin: Cabin): string {
  return `cabin-${cabin.slug}-title`;
}

/** The view from the cabin's own window, framed by that window. Slow push-in on hover. */
function CabinView({ cabin }: { cabin: Cabin }) {
  const { image } = cabin;
  return (
    <div
      className="relative isolate overflow-hidden bg-space-raised"
      style={{ aspectRatio: `${image.width} / ${image.height}` }}
    >
      <img
        src={image.src}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1800ms] ease-out-expo group-hover:scale-[1.045] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <WindowFrame kind={cabin.window} width={image.width} height={image.height} />
      <div aria-hidden="true" className="journey-grain absolute inset-0" />
    </div>
  );
}

function CabinCopy({ cabin }: { cabin: Cabin }) {
  return (
    <div className="flex flex-col">
      <p className="eyebrow text-[0.6875rem] text-ink-faint">{cabin.kind}</p>
      <h3 id={cabinTitleId(cabin)} className="display-type mt-xs text-step-5 text-ink">
        {cabin.name}
      </h3>
      <p className="mt-s max-w-[26rem] text-step-0 leading-body text-ink-muted">{cabin.view}</p>

      <dl className="mt-m grid max-w-[26rem] grid-cols-2 gap-x-m border-t border-line pt-s">
        <div className="flex flex-col gap-2xs">
          <dt className="eyebrow text-[0.6875rem] text-ink-faint">{STATION.labels.size}</dt>
          <dd className="text-step-1 text-ink tabular-nums">{cabin.size}</dd>
        </div>
        <div className="flex flex-col gap-2xs">
          <dt className="eyebrow text-[0.6875rem] text-ink-faint">{STATION.labels.priceFrom}</dt>
          <dd className="text-step-1 text-ink tabular-nums">{formatPrice(cabin.priceFromUsd)}</dd>
        </div>
      </dl>

      <ul className="mt-m flex max-w-[26rem] flex-col gap-2xs text-step--1 leading-body text-ink-muted">
        {cabin.details.map((detail) => (
          <li key={detail} className="flex gap-xs">
            <span aria-hidden="true" className="mt-[0.8em] h-px w-3 shrink-0 bg-line-strong" />
            <span>{detail}</span>
          </li>
        ))}
      </ul>

      <div className="mt-l">
        <Button to={reserveHref(cabin)} variant="ghost" arrow>
          {STATION.labels.reserve(cabin.name)}
        </Button>
      </div>
    </div>
  );
}

/** One cabin class: its window view, name, size, price, details and a reserve link. */
export function CabinCard({ cabin, layout = "stacked", className }: CabinCardProps) {
  const feature = layout === "feature";
  return (
    <article
      aria-labelledby={cabinTitleId(cabin)}
      className={cn(
        "group grid gap-m",
        feature && "lg:grid-cols-12 lg:items-end lg:gap-x-m",
        className,
      )}
    >
      <div className={cn(feature && "md:max-w-[36rem] lg:col-span-7 lg:max-w-none")}>
        <CabinView cabin={cabin} />
      </div>
      <div className={cn(feature && "lg:col-span-4 lg:col-start-9 lg:pb-s")}>
        <CabinCopy cabin={cabin} />
      </div>
    </article>
  );
}
