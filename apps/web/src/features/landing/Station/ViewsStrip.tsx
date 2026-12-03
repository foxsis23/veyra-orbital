import { FadeIn } from "../../../components/ui/FadeIn";
import { useMediaQuery, WIDE_QUERY } from "../../../lib/useMediaQuery";
import { STATION, type OrbitView } from "../content";

const { views } = STATION;

function ViewCard({ view }: { view: OrbitView }) {
  const { image } = view;
  return (
    <figure className="group">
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
        <div aria-hidden="true" className="journey-grain absolute inset-0" />
        {/* Night frames melt into the page; a hairline keeps all four the same shape. */}
        <div aria-hidden="true" className="absolute inset-0 ring-1 ring-line ring-inset" />
      </div>
      <figcaption className="mt-s flex flex-col gap-3xs border-t border-line pt-xs">
        <span className="display-type-sm text-step-2 text-ink">{view.title}</span>
        <span className="eyebrow text-[0.6875rem] text-ink-faint">{view.caption}</span>
      </figcaption>
    </figure>
  );
}

/**
 * Four views from orbit. A row of four from `lg` up; below that a
 * horizontal, snapping scroller that bleeds to the screen edges, with the
 * next card peeking in and a swipe hint as the affordance.
 */
const TITLE_ID = "station-views-title";

export function ViewsStrip() {
  // Only a scroller below `lg`: there it is a focusable region keyboard users can scroll.
  const wide = useMediaQuery(WIDE_QUERY);
  const scroller = wide
    ? {}
    : ({ tabIndex: 0, role: "region", "aria-label": views.label } as const);
  return (
    <div>
      <div className="flex items-end justify-between gap-m">
        <div>
          <p className="eyebrow text-ink-muted">{views.label}</p>
          <h3 id={TITLE_ID} className="display-type mt-xs text-step-4 text-ink">
            {views.title}
          </h3>
        </div>
        <p aria-hidden="true" className="eyebrow flex items-center gap-xs text-ink-faint lg:hidden">
          {views.hint}
          <span className="station-swipe-cue inline-block">&rarr;</span>
        </p>
      </div>

      {/* Snap keeps cards whole while swiping. */}
      <div
        {...scroller}
        className="-mx-gutter mt-m snap-x snap-mandatory scroll-px-gutter overflow-x-auto overscroll-x-contain px-gutter pb-xs [scrollbar-width:none] focus-visible:outline-offset-[-2px] lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        <ul aria-labelledby={TITLE_ID} className="flex gap-s lg:grid lg:grid-cols-4 lg:gap-m">
          {views.items.map((view, index) => (
            <li
              key={view.id}
              className="w-[72%] max-w-[20rem] shrink-0 snap-start lg:w-auto lg:max-w-none"
            >
              <FadeIn delay={index * 0.08}>
                <ViewCard view={view} />
              </FadeIn>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
