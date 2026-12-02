import { Button } from "../../components/ui/Button";
import { RevealText } from "../../components/ui/RevealText";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { LazyEarth } from "../earth/LazyEarth";

/** Placeholder hero; the full landing page replaces this in a later task. */
export function LandingPage() {
  return (
    <section className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden pt-header pb-2xl">
      {/* Earth limb behind the copy (poster first, R3F scene once near the viewport). */}
      <LazyEarth preset="hero" className="absolute inset-0 -z-10" />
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
