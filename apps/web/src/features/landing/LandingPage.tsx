import { Button } from "../../components/ui/Button";
import { RevealText } from "../../components/ui/RevealText";
import { SectionLabel } from "../../components/ui/SectionLabel";

/** Placeholder hero; the full landing page replaces this in a later task. */
export function LandingPage() {
  return (
    <section className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden pt-header pb-2xl">
      {/* Horizon: a faint warm limb just above the fold line, below all copy. */}
      <div
        aria-hidden="true"
        className="absolute top-[calc(100%-2.5rem)] left-1/2 -z-10 aspect-square w-[260vmax] -translate-x-1/2 rounded-full border-t border-line-strong bg-[radial-gradient(closest-side,rgb(230_201_146/0.10),transparent_70%)]"
      />
      <div className="container-page grid gap-l">
        <SectionLabel index="01">First departures &middot; 2031</SectionLabel>
        <RevealText
          as="h1"
          trigger="mount"
          delay={0.2}
          text="A week above the world."
          lines={["A week above", "the world."]}
          className="display-type text-step-6"
        />
        <div className="flex flex-col gap-m md:flex-row md:items-end md:justify-between">
          <p className="max-w-measure text-step-1 leading-snug text-ink-muted">
            Seven nights on a private station 400 km up. Sixteen sunrises a day, and the quiet that
            comes with them.
          </p>
          <div>
            <Button to="/reserve" arrow>
              Reserve a seat
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
