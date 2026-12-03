import { AnimatePresence, m } from "motion/react";
import { type KeyboardEvent, useCallback, useRef, useState } from "react";
import { FadeIn } from "../../../components/ui/FadeIn";
import { RevealText } from "../../../components/ui/RevealText";
import { cn } from "../../../lib/cn";
import { DURATION, EASE_OUT_QUINT, useReducedMotion } from "../../../lib/motion";
import { useMediaQuery } from "../../../lib/useMediaQuery";
import type { ExplorerHandle } from "../../earth/ExplorerControls";
import { LazyEarth } from "../../earth/LazyEarth";
import { HotspotCard } from "./HotspotCard";
import {
  EXPLORER,
  EXPLORER_HOTSPOTS,
  EXPLORER_MARKERS,
  type ExplorerHotspotId,
  GROUND_TRACK_HOTSPOT_ID,
  numeral,
  STATION_HOTSPOT_ID,
} from "./hotspots";
import { keyToRotation } from "./orbitKeys";
import { PosterMarkers } from "./PosterMarkers";
import { SunriseReadout } from "./SunriseReadout";
import { useRevealCard } from "./useRevealCard";

const TITLE_ID = "explorer-title";
const INSTRUCTIONS_ID = "explorer-instructions";

function isHotspotId(id: string): id is ExplorerHotspotId {
  return EXPLORER_HOTSPOTS.some((hotspot) => hotspot.id === id);
}

function Header() {
  return (
    <header className="grid gap-m md:grid-cols-12 md:items-end md:gap-x-m">
      <div className="md:col-span-8">
        <h2 id={TITLE_ID} className="eyebrow flex items-center gap-xs text-ink-muted">
          <span aria-hidden="true" className="h-px w-8 bg-sunrise-dim" />
          {EXPLORER.label}
        </h2>
        <RevealText
          text={EXPLORER.headline.text}
          lines={EXPLORER.headline.lines}
          className="display-type mt-s text-step-5 text-ink"
        />
      </div>
      <FadeIn className="md:col-span-4 md:pb-[0.4em]">
        <p className="max-w-[24rem] text-step-0 leading-body text-ink-muted">{EXPLORER.intro}</p>
      </FadeIn>
    </header>
  );
}

interface HotspotListProps {
  selectedId: ExplorerHotspotId | null;
  onToggle: (id: ExplorerHotspotId) => void;
  buttonRefs: React.RefObject<Map<ExplorerHotspotId, HTMLButtonElement>>;
}

function HotspotList({ selectedId, onToggle, buttonRefs }: HotspotListProps) {
  return (
    <ol aria-label={EXPLORER.listLabel}>
      {EXPLORER_HOTSPOTS.map((hotspot, index) => {
        const selected = hotspot.id === selectedId;
        return (
          <li key={hotspot.id} className="border-t border-line last:border-b">
            <button
              ref={(button) => {
                if (button) buttonRefs.current.set(hotspot.id, button);
                else buttonRefs.current.delete(hotspot.id);
              }}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(hotspot.id)}
              className={cn(
                "group flex w-full items-baseline gap-xs py-s text-left transition-colors duration-(--duration-feedback) hover:text-ink",
                selected ? "text-ink" : "text-ink-muted",
              )}
            >
              <span
                className={cn(
                  "w-8 shrink-0 font-sans text-[0.6875rem] tracking-eyebrow tabular-nums transition-colors duration-(--duration-feedback)",
                  selected ? "text-sunrise" : "text-ink-faint",
                )}
              >
                {numeral(index)}
              </span>
              <span className="display-type text-step-2 transition-transform duration-(--duration-quick) ease-out-expo group-hover:translate-x-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">
                {hotspot.title}
              </span>
              <span className="eyebrow ml-auto hidden text-ink-faint sm:inline">
                {hotspot.kind}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

interface CardRegionProps {
  selectedId: ExplorerHotspotId | null;
  onClose: () => void;
  regionRef: React.RefObject<HTMLDivElement | null>;
  className?: string;
}

/** Polite live region: selecting a place announces its card once. */
function CardRegion({ selectedId, onClose, regionRef, className }: CardRegionProps) {
  const reducedMotion = useReducedMotion();
  const index = EXPLORER_HOTSPOTS.findIndex((hotspot) => hotspot.id === selectedId);
  const hotspot = EXPLORER_HOTSPOTS[index];

  return (
    <div ref={regionRef} aria-live="polite" className={className}>
      <AnimatePresence mode="wait" initial={false}>
        {hotspot && (
          <m.div
            key={hotspot.id}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
            transition={{ duration: DURATION.quick / 1.5, ease: EASE_OUT_QUINT }}
          >
            <HotspotCard
              hotspot={hotspot}
              index={index}
              closeLabel={EXPLORER.close}
              onClose={onClose}
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * The centrepiece (spec 7.4 item 4): a globe you can turn, the station on its
 * orbit, and four places to visit. The HTML list mirrors every hotspot, so the
 * explorer works the same over the static poster (reduced motion, no WebGL,
 * lost context) as over the live scene.
 */
export function OrbitExplorer() {
  const [selectedId, setSelectedId] = useState<ExplorerHotspotId | null>(null);
  const [live, setLive] = useState(false);
  const handleRef = useRef<ExplorerHandle>(null);
  const buttonRefs = useRef(new Map<ExplorerHotspotId, HTMLButtonElement>());
  const cardRef = useRef<HTMLDivElement>(null);
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const revealCardNext = useRevealCard(cardRef, selectedId);

  /** A pick on the globe (live markers or poster markers). */
  const selectOnGlobe = useCallback(
    (id: string) => {
      if (!isHotspotId(id)) return;
      revealCardNext();
      setSelectedId(id);
    },
    [revealCardNext],
  );

  const toggle = (id: ExplorerHotspotId) =>
    setSelectedId((current) => (current === id ? null : id));

  const closeAndRefocus = () => {
    const id = selectedId;
    setSelectedId(null);
    if (id) buttonRefs.current.get(id)?.focus();
  };

  const onSectionKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || selectedId === null) return;
    event.preventDefault();
    setSelectedId(null);
  };

  const onGlobeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = keyToRotation(event.key);
    if (!step) return;
    event.preventDefault();
    handleRef.current?.rotateBy(step);
  };

  return (
    <section
      id="explorer"
      aria-labelledby={TITLE_ID}
      className="py-section"
      onKeyDown={onSectionKeyDown}
    >
      <div className="container-page">
        <Header />
        <div className="mt-2xl grid gap-l lg:mt-3xl lg:grid-cols-12 lg:items-center lg:gap-x-m">
          <div className="relative lg:col-span-8">
            <div className="relative aspect-square w-full lg:aspect-auto lg:h-[min(80vh,56rem)]">
              <div
                role={live ? "application" : undefined}
                aria-label={live ? EXPLORER.globeLabel : undefined}
                aria-describedby={live ? INSTRUCTIONS_ID : undefined}
                tabIndex={live ? 0 : undefined}
                onKeyDown={live ? onGlobeKeyDown : undefined}
                className={cn(
                  "absolute inset-0 outline-offset-[-1px]",
                  live && "cursor-grab active:cursor-grabbing",
                )}
              >
                <LazyEarth
                  preset="explorer"
                  interactive
                  hotspots={EXPLORER_MARKERS}
                  onHotspot={selectOnGlobe}
                  selectedId={selectedId}
                  stationId={STATION_HOTSPOT_ID}
                  groundTrackId={GROUND_TRACK_HOTSPOT_ID}
                  handleRef={handleRef}
                  onLiveChange={setLive}
                  className="size-full"
                />
              </div>
              <PosterMarkers
                selectedId={selectedId}
                onSelect={(id) => {
                  revealCardNext();
                  toggle(id);
                }}
                className={cn(
                  "transition-[opacity,visibility] duration-(--duration-base) ease-out-quint",
                  live ? "invisible opacity-0" : "opacity-100",
                )}
              />
            </div>
            {live && (
              <p
                id={INSTRUCTIONS_ID}
                className="eyebrow mt-xs text-ink-faint lg:absolute lg:top-0 lg:left-0 lg:mt-0"
              >
                <span aria-hidden="true">
                  {coarsePointer ? EXPLORER.hint.touch : EXPLORER.hint.pointer}
                </span>
                <span className="sr-only">{EXPLORER.instructions}</span>
              </p>
            )}
            <SunriseReadout className="mt-m lg:absolute lg:top-0 lg:right-0 lg:mt-0" />
          </div>
          <div className="flex flex-col gap-m lg:col-span-4">
            <HotspotList selectedId={selectedId} onToggle={toggle} buttonRefs={buttonRefs} />
            {/* Height reserved on wide screens so the centred column never jumps. */}
            <CardRegion
              selectedId={selectedId}
              onClose={closeAndRefocus}
              regionRef={cardRef}
              className="lg:min-h-[19rem]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
