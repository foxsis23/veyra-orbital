import { Faq } from "./Faq";
import { Hero } from "./Hero";
import { Journey } from "./Journey/Journey";
import { OrbitExplorer } from "./OrbitExplorer/OrbitExplorer";
import { Station } from "./Station/Station";
import { Tiers } from "./Tiers";

/**
 * The landing page, top to bottom (spec 7.4). The footer belongs to the layout
 * (outside <main>, so it is the contentinfo landmark on every route).
 */
export function LandingPage() {
  return (
    <>
      <Hero />
      <Journey />
      <Station />
      <OrbitExplorer />
      <Tiers />
      <Faq />
    </>
  );
}
