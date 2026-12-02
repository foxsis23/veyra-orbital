import { LOW_AVAILABILITY } from "./flowReducer";
import { formatPrice } from "../../lib/format";

interface AvailabilityProps {
  remaining: number;
  /** Lowest available price; omitted when nothing is left. */
  priceFrom?: number;
}

/** Price line plus a quiet availability note: "from $1,250,000 · Few cabins left". */
export function Availability({ remaining, priceFrom }: AvailabilityProps) {
  if (remaining <= 0 || priceFrom === undefined) {
    return <span className="text-step--1 text-ink-muted">Fully booked</span>;
  }
  return (
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-step--1 text-ink-muted">
        from <span className="text-ink tabular-nums">{formatPrice(priceFrom)}</span>
      </span>
      {remaining <= LOW_AVAILABILITY && (
        <span className="text-step--1 text-sunrise-dim">Few cabins left</span>
      )}
    </span>
  );
}
