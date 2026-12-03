import { Hero } from "./Hero";
import { Journey } from "./Journey/Journey";
import { OrbitExplorer } from "./OrbitExplorer/OrbitExplorer";
import { Station } from "./Station/Station";

/**
 * The landing page, top to bottom (spec 7.4). Later tasks append, in order:
 * Journey (#journey), Station, OrbitExplorer, Tiers, Faq, Footer.
 */
export function LandingPage() {
  return (
    <>
      <Hero />
      <Journey />
      <Station />
      <OrbitExplorer />
    </>
  );
}
