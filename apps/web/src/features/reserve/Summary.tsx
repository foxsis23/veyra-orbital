import type { MissionDTO } from "@veyra/shared";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import type { FlowState } from "./flowReducer";
import { formatPrice } from "../../lib/format";
import { formatDate, nightsBetween } from "./format";

interface SummaryProps {
  state: FlowState;
  mission?: MissionDTO;
}

const NOT_CHOSEN = <span className="text-ink-faint">Not chosen yet</span>;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-s border-t border-line py-xs first:border-t-0 first:pt-0">
      <dt className="text-step--1 text-ink-faint">{label}</dt>
      <dd className="text-right text-step--1 text-ink">{children}</dd>
    </div>
  );
}

function selection({ state, mission }: SummaryProps) {
  const cabin = mission?.cabins.find((candidate) => candidate.slug === state.cabin);
  return { cabin, mission };
}

function SummaryList(props: SummaryProps) {
  const { cabin, mission } = selection(props);
  return (
    <dl className="flex flex-col">
      <Row label="Departure">{mission ? formatDate(mission.departureDate) : NOT_CHOSEN}</Row>
      <Row label="Mission">
        {mission ? (
          <span className="tabular-nums">
            {mission.code} &middot; {nightsBetween(mission.departureDate, mission.returnDate)}{" "}
            nights
          </span>
        ) : (
          NOT_CHOSEN
        )}
      </Row>
      <Row label="Cabin">{cabin ? cabin.name : NOT_CHOSEN}</Row>
      {cabin && (
        <Row label="Cabin rate">
          <span className="tabular-nums">from {formatPrice(cabin.priceFrom)}</span>
        </Row>
      )}
    </dl>
  );
}

const NOTE = "Nothing is charged today. Our concierge confirms every reservation personally.";

/** Sticky side panel on desktop. */
export function SummaryPanel({ className, ...props }: SummaryProps & { className?: string }) {
  return (
    <aside aria-labelledby="reserve-summary-title" className={className}>
      <div className="flex flex-col gap-m rounded-card border border-line p-m">
        <p id="reserve-summary-title" className="eyebrow text-ink-muted">
          Your reservation
        </p>
        <SummaryList {...props} />
        <p className="text-step--1 text-ink-faint">{NOTE}</p>
      </div>
    </aside>
  );
}

/** Collapsed disclosure above the actions on small screens. */
export function SummaryDisclosure({ className, ...props }: SummaryProps & { className?: string }) {
  const { cabin, mission } = selection(props);
  const brief = [mission && formatDate(mission.departureDate), cabin?.name]
    .filter(Boolean)
    .join(" · ");

  return (
    <details className={cn("group rounded-card border border-line", className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-s px-s py-xs [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col">
          <span className="eyebrow text-ink-muted">Your reservation</span>
          <span className="truncate pt-1 text-step--1 text-ink">
            {brief || "Nothing chosen yet"}
          </span>
        </span>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="size-4 shrink-0 text-ink-faint transition-transform duration-(--duration-feedback) ease-out-quint group-open:rotate-180"
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      </summary>
      <section aria-label="Your reservation" className="flex flex-col gap-s px-s pt-2xs pb-s">
        <SummaryList {...props} />
        <p className="text-step--1 text-ink-faint">{NOTE}</p>
      </section>
    </details>
  );
}
