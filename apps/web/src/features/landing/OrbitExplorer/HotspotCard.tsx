import { type ExplorerHotspot, numeral } from "./hotspots";

interface HotspotCardProps {
  hotspot: ExplorerHotspot;
  /** Position in the list, from 0: the card carries the same numeral. */
  index: number;
  closeLabel: string;
  onClose: () => void;
}

/** The selected place: kind, title, a line or two, and one key fact. */
export function HotspotCard({ hotspot, index, closeLabel, onClose }: HotspotCardProps) {
  const titleId = `explorer-card-${hotspot.id}`;
  return (
    <article
      aria-labelledby={titleId}
      className="relative border border-line bg-space-overlay p-m backdrop-blur-md"
    >
      <p className="eyebrow flex items-center gap-xs pr-l text-ink-muted">
        <span className="text-sunrise tabular-nums">{numeral(index)}</span>
        <span aria-hidden="true" className="h-px w-6 bg-line-strong" />
        <span>{hotspot.kind}</span>
      </p>
      <h3 id={titleId} className="display-type-sm mt-s text-step-3 text-ink">
        {hotspot.title}
      </h3>
      <p className="mt-xs text-step-0 leading-body text-ink-muted">{hotspot.description}</p>
      <dl className="mt-s flex items-baseline justify-between gap-s border-t border-line pt-s">
        <dt className="eyebrow text-ink-faint">{hotspot.fact.label}</dt>
        <dd className="display-type-sm text-step-2 text-ink tabular-nums">{hotspot.fact.value}</dd>
      </dl>
      <button
        type="button"
        onClick={onClose}
        aria-label={`${closeLabel}: ${hotspot.title}`}
        className="absolute top-xs right-xs grid size-10 place-items-center text-ink-muted transition-colors duration-(--duration-feedback) hover:text-ink"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      </button>
    </article>
  );
}
