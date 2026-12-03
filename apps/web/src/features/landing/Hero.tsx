import type { ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { RevealText } from "../../components/ui/RevealText";
import { cn } from "../../lib/cn";
import { useReducedMotion } from "../../lib/motion";
import { LazyEarth } from "../earth/LazyEarth";
import { HERO } from "./content";

/**
 * Opening choreography, in seconds. The scene itself (veil lifting, limb glow
 * brightening) runs in CSS (`hero-veil`, `hero-glow` in index.css) so the
 * poster gets it before any JS animation features load.
 */
const CUE = {
  eyebrow: 0.1,
  headline: 0.15,
  lede: 0.65,
  ctas: 0.8,
  details: 1.0,
  scrollCue: 1.2,
} as const;

/** Headline lines: shorter than the shared reveal so the last line lands within 1.2s (brief). */
const HEADLINE = { duration: 0.85, stagger: 0.1 } as const;

/** When the last headline line comes to rest, in seconds. */
export const HERO_HEADLINE_END_S =
  CUE.headline + (HERO.headline.lines.length - 1) * HEADLINE.stagger + HEADLINE.duration;

interface RiseProps {
  delay: number;
  className?: string;
  children: ReactNode;
}

/**
 * Fade + short rise on mount (`hero-rise` in index.css). CSS, not Motion: it
 * runs from the first render, so the hero copy (the LCP candidate) is never
 * held back by the lazily loaded animation features. Under reduced motion:
 * present immediately, no transform.
 */
function Rise({ delay, className, children }: RiseProps) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return <div className={className}>{children}</div>;
  return (
    <div className={cn("hero-rise", className)} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

/** Scene layers: Earth (poster, then canvas), a lifting veil, the sunrise glow, legibility scrims. */
function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      {/* Poster and canvas share this one absolutely positioned layer: no layout shift on swap. */}
      {/* Taller than the hero on narrow screens: pushes the limb below the stacked copy. */}
      {/* Phones keep the poster (a frame of this same scene): the live globe is saved for the explorer. */}
      <LazyEarth
        preset="hero"
        posterOnPhones
        className="absolute inset-x-0 top-0 h-[116%] md:h-full"
      />
      <div className="hero-glow absolute inset-0" />
      {/* Top scrim: keeps the copy AA where the limb climbs high on narrow screens. */}
      <div className="absolute inset-x-0 top-0 h-[70%] bg-linear-to-b from-space/70 via-space/35 to-transparent" />
      {/* Bottom scrim: quiets city lights under the mission details. */}
      <div className="absolute inset-x-0 bottom-0 h-[40%] bg-linear-to-t from-space/95 via-space/65 to-transparent md:h-[34%]" />
      <div className="hero-veil absolute inset-0 bg-space" />
    </div>
  );
}

function HeroDetails() {
  return (
    <Rise delay={CUE.details} className="relative">
      <dl
        aria-label={HERO.detailsLabel}
        className="grid grid-cols-2 gap-x-m gap-y-s border-t border-line pt-s sm:grid-cols-4 lg:max-w-[46rem]"
      >
        {HERO.details.map((detail) => (
          <div key={detail.label} className="flex flex-col gap-2xs">
            <dt className="eyebrow text-[0.6875rem] text-ink-faint">{detail.label}</dt>
            <dd className="text-step-0 font-medium text-ink tabular-nums">{detail.value}</dd>
          </div>
        ))}
      </dl>
    </Rise>
  );
}

function ScrollCue() {
  return (
    <Rise delay={CUE.scrollCue} className="hidden items-center gap-xs text-ink-faint lg:flex">
      <span className="eyebrow text-[0.6875rem]">{HERO.scrollCue}</span>
      <span aria-hidden="true" className="relative block h-12 w-px overflow-hidden bg-line">
        <span className="hero-scroll-line absolute inset-x-0 top-0 h-1/2 bg-ink-muted" />
      </span>
    </Rise>
  );
}

/**
 * Landing hero: Earth's limb at dawn behind a three-line display headline.
 * Copy sits in the dark upper field; the mission facts rest over the night side.
 */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[max(100svh,40rem)] flex-col overflow-hidden"
    >
      <HeroBackdrop />

      <div className="container-page flex flex-1 flex-col pt-header">
        <div className="grid gap-l pt-l md:pt-xl lg:grid-cols-12 lg:items-end lg:gap-x-m lg:pt-2xl">
          <div className="lg:col-span-8">
            <Rise delay={CUE.eyebrow}>
              <p className="eyebrow flex items-center gap-xs text-ink-muted">
                <span aria-hidden="true" className="h-px w-8 bg-sunrise-dim" />
                {HERO.eyebrow}
              </p>
            </Rise>
            <RevealText
              as="h1"
              id="hero-title"
              trigger="mount"
              delay={CUE.headline}
              duration={HEADLINE.duration}
              stagger={HEADLINE.stagger}
              text={HERO.headline.text}
              lines={HERO.headline.lines}
              className="display-type mt-s text-[length:min(var(--step-6),11.4vw)] text-ink [text-wrap:initial]"
            />
          </div>

          <div className="flex flex-col gap-m lg:col-span-4 lg:pb-[0.6em]">
            <Rise delay={CUE.lede}>
              <p className="max-w-[24rem] text-step-0 leading-body text-ink-muted">{HERO.lede}</p>
            </Rise>
            <Rise delay={CUE.ctas} className="flex flex-wrap items-center gap-x-m gap-y-s">
              <Button to={HERO.primaryCta.href} arrow>
                {HERO.primaryCta.label}
              </Button>
              <a
                href={HERO.secondaryCta.href}
                className="group inline-flex min-h-11 items-center text-step-0 font-medium text-ink"
              >
                <span className="bg-linear-to-r from-ink to-ink bg-[length:100%_1px] bg-[position:left_bottom] bg-no-repeat pb-0.5 transition-[background-size] duration-(--duration-quick) ease-out-expo group-hover:bg-[length:0%_1px]">
                  {HERO.secondaryCta.label}
                </span>
              </a>
            </Rise>
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-m pt-2xl pb-l">
          <HeroDetails />
          <ScrollCue />
        </div>
      </div>
    </section>
  );
}
