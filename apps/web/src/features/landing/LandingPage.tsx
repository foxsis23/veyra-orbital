import { Hero } from "./Hero";

/**
 * The landing page, top to bottom (spec 7.4). Later tasks append, in order:
 * Journey (#journey), Station, OrbitExplorer, Tiers, Faq, Footer.
 */
export function LandingPage() {
  return (
    <>
      <Hero />
      {/* Placeholder anchor target for "Explore the journey" until the Journey section lands. */}
      <section id="journey" aria-label="The journey" className="min-h-[60svh]" />
    </>
  );
}
