import type { MissionDTO, ReservationCreatedDTO } from "@veyra/shared";
import { m } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { EASE_OUT_EXPO, useReducedMotion } from "../../lib/motion";
import { focusAndRevealStep } from "./revealStep";
import { formatDate, nightsBetween } from "./format";

interface ConfirmationScreenProps {
  result: ReservationCreatedDTO;
  /** The departure as loaded, for the return date and cabin name; optional on purpose. */
  mission?: MissionDTO;
  email?: string;
}

const TITLE_ID = "reserve-confirmation-title";

function nextSteps(email: string | undefined): string[] {
  return [
    email
      ? `Our concierge will contact you at ${email} within two working days. Keep your reference to hand.`
      : "Our concierge will contact you within two working days. Keep your reference to hand.",
    "Together you'll arrange medical screening and plan the six-week training schedule.",
    "Nothing is charged until your flight surgeon clears you for launch.",
  ];
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3xs border-t border-line pt-s">
      <dt className="eyebrow text-ink-faint">{label}</dt>
      <dd className="display-type-sm text-step-2 text-ink tabular-nums">{children}</dd>
    </div>
  );
}

const reveal = (delay: number) =>
  ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0, transition: { duration: 1, delay, ease: EASE_OUT_EXPO } },
  }) as const;

/** The end of the flow: the reference, front and centre, and what happens next. */
export function ConfirmationScreen({ result, mission, email }: ConfirmationScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const motion = (delay: number) => (reducedMotion ? {} : reveal(delay));
  const cabinName =
    mission?.cabins.find((cabin) => cabin.slug === result.cabin)?.name ??
    result.cabin.charAt(0).toUpperCase() + result.cabin.slice(1);
  const returnDate = mission?.code === result.missionCode ? mission.returnDate : undefined;

  // The page changed under the visitor: land focus on the outcome.
  useEffect(() => {
    focusAndRevealStep(headingRef.current, sectionRef.current);
  }, []);

  return (
    <section ref={sectionRef} aria-labelledby={TITLE_ID} className="flex max-w-4xl flex-col gap-xl">
      <m.div {...motion(0)} className="flex flex-col gap-s">
        <p id={TITLE_ID} className="eyebrow text-ink-muted">
          Reservation received
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="display-type text-step-5 text-ink focus:outline-none"
        >
          Your seat is held.
        </h1>
      </m.div>

      <m.div {...motion(0.15)} className="flex flex-col gap-2xs">
        <p className="text-step--1 text-ink-faint">Reference</p>
        <p className="display-type text-[min(var(--step-6),10.5vw)] tracking-normal whitespace-nowrap text-sunrise tabular-nums">
          {result.reference}
        </p>
      </m.div>

      <m.dl {...motion(0.3)} className="grid gap-m sm:grid-cols-3">
        <Detail label="Mission">{result.missionCode}</Detail>
        <Detail label="Departure">
          {formatDate(result.departureDate)}
          {returnDate && (
            <span className="block pt-3xs font-sans text-step--1 text-ink-muted">
              {nightsBetween(result.departureDate, returnDate)} nights &middot; returns{" "}
              {formatDate(returnDate)}
            </span>
          )}
        </Detail>
        <Detail label="Cabin">{cabinName}</Detail>
      </m.dl>

      <m.div {...motion(0.45)} className="flex flex-col gap-m border-t border-line pt-l">
        <h2 className="text-step-3 text-ink">What happens next</h2>
        <ol className="flex max-w-measure flex-col gap-s">
          {nextSteps(email).map((line, index) => (
            <li key={index} className="grid grid-cols-[2rem_1fr] gap-xs text-ink-muted">
              <span className="display-type-sm text-step-1 text-ink-faint tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
        <div className="pt-s">
          <Button to="/" arrow>
            Return home
          </Button>
        </div>
      </m.div>
    </section>
  );
}
