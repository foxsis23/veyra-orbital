import { useCallback, useState } from "react";
import { useReducedMotion } from "../../../lib/motion";
import { DESKTOP_QUERY, useMediaQuery } from "../../../lib/useMediaQuery";
import { JourneyPinned } from "./JourneyPinned";
import { JourneyStacked } from "./JourneyStacked";

/**
 * Journey scroll story (spec 7.4 item 2): launch, orbit, station, return.
 * Desktop with motion gets the pinned, scrubbed stage; phones, reduced motion,
 * and a failed GSAP load get the same chapters stacked as plain sections.
 */
export function Journey() {
  const reducedMotion = useReducedMotion();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [unavailable, setUnavailable] = useState(false);
  const markUnavailable = useCallback(() => setUnavailable(true), []);

  if (desktop && !reducedMotion && !unavailable) {
    return <JourneyPinned onUnavailable={markUnavailable} />;
  }
  return <JourneyStacked reducedMotion={reducedMotion} />;
}
