import { useEffect, useState } from "react";
import { cn } from "../../../lib/cn";
import { EXPLORER } from "./hotspots";
import { formatCountdown, STATION_ORBIT, sunriseCountdown } from "./sunrise";

const TICK_MS = 1000;

/**
 * "Next sunrise aboard in mm:ss", computed live from the station's orbital
 * phase and the sun. A timer role: assistive tech does not announce every tick.
 */
export function SunriseReadout({ className }: { className?: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const countdown = sunriseCountdown(now, STATION_ORBIT);
  if (!countdown) return null;
  const { sunrise } = EXPLORER;

  return (
    <div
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
