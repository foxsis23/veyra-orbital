import { m } from "motion/react";
import type { ReactNode } from "react";
import { DURATION, EASE_OUT_QUINT } from "../../../lib/motion";
import { ChapterArt } from "./art/ChapterArt";
import { ChapterText } from "./Chapter";
import { CHAPTERS, chapterTitleId, JOURNEY, type Chapter } from "./chapters";
import { JourneyHeading } from "./JourneyHeading";

interface FadeInProps {
  /** Under reduced motion the content is simply there: no fade, no transform. */
  still: boolean;
  children: ReactNode;
}

/** Each chapter fades in (and rises a touch) the first time it enters the viewport. */
function FadeIn({ still, children }: FadeInProps) {
  if (still) return <div>{children}</div>;
  return (
    <m.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: DURATION.slow, ease: EASE_OUT_QUINT }}
    >
      {children}
    </m.div>
  );
}

function StackedChapter({ chapter }: { chapter: Chapter }) {
  return (
    <article
      aria-labelledby={chapterTitleId(chapter)}
      className="grid gap-m md:grid-cols-12 md:items-end md:gap-x-m"
    >
      <div className="relative isolate aspect-[4/3] overflow-hidden bg-space-raised sm:aspect-[3/2] md:col-span-7 md:aspect-[16/10]">
        <ChapterArt id={chapter.id} />
        <div aria-hidden="true" className="journey-grain absolute inset-0" />
        <span
          aria-hidden="true"
          className="display-type absolute bottom-s left-s text-step-5 leading-none text-ink/90 tabular-nums"
        >
          {chapter.index}
        </span>
      </div>
      <div className="md:col-span-5 md:pb-s">
        <ChapterText chapter={chapter} variant="stacked" />
      </div>
    </article>
  );
}

/**
 * Below 768px, or with reduced motion: the chapters as ordinary sections,
 * each with its visual. No pin, no scrub.
 */
export function JourneyStacked({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <section
      id="journey"
      aria-labelledby="journey-title"
      data-layout="stacked"
      className="py-section"
    >
      <div className="container-page">
        <header className="max-w-[44rem]">
          <JourneyHeading />
          <p className="display-type mt-s text-step-4 text-ink">{JOURNEY.intro}</p>
        </header>
        <ol className="mt-xl flex flex-col gap-2xl md:mt-2xl md:gap-3xl">
          {CHAPTERS.map((chapter) => (
            <li key={chapter.id}>
              <FadeIn still={reducedMotion}>
                <StackedChapter chapter={chapter} />
              </FadeIn>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
