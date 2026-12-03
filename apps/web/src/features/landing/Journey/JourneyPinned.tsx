import { useEffect, useRef, useState } from "react";
import { cn } from "../../../lib/cn";
import { ChapterArt } from "./art/ChapterArt";
import { ChapterText } from "./Chapter";
import { CHAPTERS, JOURNEY } from "./chapters";
import type { JourneyTimelineHandle } from "./journeyTimeline";
import { JourneyHeading } from "./JourneyHeading";

interface JourneyPinnedProps {
  /** The timeline chunk failed to load: the parent falls back to stacked chapters. */
  onUnavailable: () => void;
}

/** The large chapter numeral: one masked strip of 01-04 that rolls as chapters change. */
function RollingNumeral() {
  return (
    <div
      aria-hidden="true"
      className="display-type h-[1em] overflow-hidden text-[length:min(var(--step-6),13vh)] leading-none text-ink tabular-nums"
    >
      <div data-journey-numerals>
        {CHAPTERS.map((chapter) => (
          <span key={chapter.id} className="block h-[1em]">
            {chapter.index}
          </span>
        ))}
      </div>
    </div>
  );
}

interface RailProps {
  active: number;
  /** False until the scroll timeline exists: the ticks have nowhere to scroll to yet. */
  ready: boolean;
  onSelect: (index: number) => void;
}

/** Progress rail: a hairline that fills with scroll, one labelled tick per chapter. */
function Rail({ active, ready, onSelect }: RailProps) {
  return (
    <nav
      aria-label={JOURNEY.railLabel}
      className="absolute top-1/2 right-gutter z-10 hidden -translate-y-1/2 md:block"
    >
      <ol className="relative flex flex-col gap-m">
        <li
          aria-hidden="true"
          className="absolute top-[1.375rem] right-[5px] bottom-[1.375rem] w-px bg-line"
        >
          <span data-journey-rail-fill className="absolute inset-0 origin-top bg-sunrise-dim" />
        </li>
        {CHAPTERS.map((chapter, index) => {
          const current = index === active;
          return (
            <li key={chapter.id}>
              <button
                type="button"
                onClick={() => ready && onSelect(index)}
                aria-disabled={ready ? undefined : true}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "group flex min-h-11 w-full items-center justify-end gap-s text-ink-faint transition-colors duration-(--duration-feedback) hover:text-ink",
                  current && "text-ink",
                )}
              >
                {/* Tablets: dots only (labels would sit on the art); the name stays for AT. */}
                <span className="eyebrow text-[0.6875rem] tabular-nums max-lg:sr-only">
                  {chapter.index}
                  <span className="ml-2xs">{chapter.name}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative block size-[11px] rounded-full border border-line-strong bg-space transition-colors duration-(--duration-feedback)",
                    current && "border-sunrise bg-sunrise",
                  )}
                />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Stage backdrop: the four chapter visuals stacked, colour washes, legibility scrims, grain. */
function Backdrop() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      {CHAPTERS.map((chapter, index) => (
        <ChapterArt key={chapter.id} id={chapter.id} className={cn(index > 0 && "opacity-0")} />
      ))}
      <div
        data-journey-wash="warm"
        className="absolute inset-0 bg-[#e39a52] opacity-0 mix-blend-soft-light"
      />
      <div
        data-journey-wash="cool"
        className="absolute inset-0 bg-[#4f7fbf] opacity-0 mix-blend-soft-light"
      />
      <div className="absolute inset-y-0 left-0 w-[72%] bg-linear-to-r from-space/90 via-space/55 to-transparent" />
      <div className="absolute inset-x-0 top-0 h-[28%] bg-linear-to-b from-space/70 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[18%] bg-linear-to-t from-space/60 to-transparent" />
      <div className="journey-grain absolute inset-0" />
    </div>
  );
}

/**
 * Desktop with motion: one full-viewport stage, pinned for three screens of
 * scroll while the chapters crossfade (see journeyTimeline). Every chapter's
 * text stays in the DOM; hidden ones are only transparent, never removed.
 */
export function JourneyPinned({ onUnavailable }: JourneyPinnedProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<JourneyTimelineHandle | null>(null);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let disposed = false;

    import("./journeyTimeline")
      .then(({ createJourneyTimeline }) =>
        createJourneyTimeline(stage, { onChapterChange: setActive }),
      )
      .then((handle) => {
        if (disposed) {
          handle.revert();
          return;
        }
        timelineRef.current = handle;
        setReady(true);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.warn("Journey scroll story unavailable, showing static chapters.", error);
        onUnavailable();
      });

    return () => {
      disposed = true;
      timelineRef.current?.revert();
      timelineRef.current = null;
    };
  }, [onUnavailable]);

  return (
    <section
      id="journey"
      aria-labelledby="journey-title"
      data-layout="pinned"
      // Full-bleed stage: land flush with the top, under the transparent header.
      // min-h reserves the stage plus the pin's +300% scroll length (journeyTimeline
      // SCROLL_LENGTH) before GSAP loads, so the pin spacer does not shift later sections.
      className="relative min-h-[calc(max(100svh,34rem)+300vh)] scroll-mt-[calc(var(--spacing-header)*-1)]"
    >
      <div
        ref={stageRef}
        data-journey-stage
        className="relative isolate h-svh min-h-[34rem] overflow-hidden"
      >
        <Backdrop />
        <div className="container-page relative flex h-full flex-col pt-header">
          <JourneyHeading className="pt-s" />
          <div className="grid flex-1 grid-cols-12 items-center gap-x-m pb-xl">
            <div className="col-span-8 lg:col-span-6">
              <RollingNumeral />
              <div className="mt-s grid">
                {CHAPTERS.map((chapter, index) => (
                  <div
                    key={chapter.id}
                    data-journey-text
                    className={cn("[grid-area:1/1]", index > 0 && "opacity-0")}
                  >
                    <ChapterText chapter={chapter} variant="pinned" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <Rail
            active={active}
            ready={ready}
            onSelect={(index) => timelineRef.current?.scrollToChapter(index)}
          />
        </div>
      </div>
    </section>
  );
}
