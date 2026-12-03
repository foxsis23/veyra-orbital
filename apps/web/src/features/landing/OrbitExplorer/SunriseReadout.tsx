import { type RefObject, useEffect, useRef, useState } from "react";
import { cn } from "../../../lib/cn";
import { EXPLORER } from "./hotspots";
import { formatCountdown, STATION_ORBIT, sunriseCountdown } from "./sunrise";

const TICK_MS = 1000;

/**
 * Wall-clock time, refreshed every `tickMs` while the element is on screen and
 * the tab is visible; paused otherwise, and caught up the moment it is seen again.
 */
function useLiveClock(ref: RefObject<HTMLElement | null>, tickMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      setInView(entry.isIntersecting);
      if (entry.isIntersecting) setNow(Date.now());
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  useEffect(() => {
    const onVisibility = () => {
      setPageVisible(!document.hidden);
      if (!document.hidden) setNow(Date.now());
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const live = inView && pageVisible;
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [live, tickMs]);

  return now;
}

/**
 * "Next sunrise aboard in mm:ss", computed live from the station's orbital
 * phase and the sun. A timer role: assistive tech does not announce every tick.
 * Ticks only while on screen and the tab is visible; catches up on return.
 */
export function SunriseReadout({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const now = useLiveClock(rootRef, TICK_MS);

  const countdown = sunriseCountdown(now, STATION_ORBIT);
  if (!countdown) return null;
  const { sunrise } = EXPLORER;

  return (
    <div
      ref={rootRef}
      className={cn(
        "grid grid-cols-[1fr_auto] items-end gap-x-s border-t border-line pt-s [grid-template-areas:'label_timer'_'state_timer']",
        "lg:grid-cols-1 lg:justify-items-end lg:gap-y-2xs lg:border-0 lg:pt-0 lg:text-right lg:[grid-template-areas:'label'_'timer'_'state']",
        className,
      )}
    >
      <p className="eyebrow text-ink-muted [grid-area:label]">{sunrise.label}</p>
      <p
        role="timer"
        className="display-type text-step-4 leading-none lg:text-step-3 text-ink tabular-nums [grid-area:timer]"
      >
        {formatCountdown(countdown.seconds)}
      </p>
      <p className="mt-3xs flex items-center gap-2xs text-step--1 text-ink-faint [grid-area:state]">
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            countdown.inShadow ? "bg-ink-faint" : "bg-sunrise",
          )}
        />
        {countdown.inShadow ? sunrise.inShadow : sunrise.inSunlight}
      </p>
    </div>
  );
}
