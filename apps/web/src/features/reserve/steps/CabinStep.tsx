import type { CabinAvailabilityDTO, CabinSlug, MissionDTO } from "@veyra/shared";
import { Availability } from "../Availability";
import { formatDate } from "../format";
import { MissionsGate } from "../MissionsGate";
import { OptionCard } from "../OptionCard";
import { StepHeading } from "../StepHeading";
import type { MissionsState } from "../useMissions";

const HEADING_ID = "reserve-step-cabin";

/** One line per cabin class; the landing page carries the long-form story. */
const CABIN_NOTES: Record<CabinSlug, string> = {
  ascent: "A private berth and a seat in the shared observation lounge.",
  orbit: "A suite on the Earth-facing ring with its own viewport.",
  zenith: "The crown module: a panoramic cupola, private dining, a dedicated crew host.",
};

interface CabinStepProps {
  missions: MissionsState & { retry: () => void };
  missionId?: string;
  selected?: CabinSlug;
  onSelect: (cabin: CabinAvailabilityDTO) => void;
  autoFocus: boolean;
}

function CabinOption({
  cabin,
  checked,
  onSelect,
}: {
  cabin: CabinAvailabilityDTO;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <OptionCard
      name="cabin"
      value={cabin.slug}
      checked={checked}
      disabled={cabin.remaining <= 0}
      onSelect={onSelect}
    >
      <span className="flex flex-col gap-s pr-8 sm:flex-row sm:items-end sm:justify-between sm:gap-l">
        <span className="flex flex-col gap-2xs">
          <span className="font-display text-step-3 leading-heading tracking-heading text-ink">
            {cabin.name}
          </span>
          <span className="max-w-[34ch] text-step--1 text-ink-muted">
            {CABIN_NOTES[cabin.slug]}
          </span>
        </span>
        <span className="shrink-0">
          <Availability
            remaining={cabin.remaining}
            priceFrom={cabin.remaining > 0 ? cabin.priceFrom : undefined}
          />
        </span>
      </span>
    </OptionCard>
  );
}

function CabinOptions({
  mission,
  selected,
  onSelect,
}: {
  mission: MissionDTO;
  selected?: CabinSlug;
  onSelect: (cabin: CabinAvailabilityDTO) => void;
}) {
  return (
    <div className="flex flex-col gap-s">
      <p className="text-step--1 text-ink-faint">
        Departing {formatDate(mission.departureDate)} &middot; {mission.code} &middot; up to two
        guests per cabin
      </p>
      <div role="radiogroup" aria-labelledby={HEADING_ID} className="flex flex-col gap-xs">
        {mission.cabins.map((cabin) => (
          <CabinOption
            key={cabin.slug}
            cabin={cabin}
            checked={cabin.slug === selected}
            onSelect={() => onSelect(cabin)}
          />
        ))}
      </div>
    </div>
  );
}

export function CabinStep({ missions, missionId, selected, onSelect, autoFocus }: CabinStepProps) {
  return (
    <div className="flex flex-col gap-l">
      <StepHeading id={HEADING_ID} index={1} title="Choose your cabin" autoFocus={autoFocus}>
        Every cabin sleeps two and shares the same sixteen sunrises a day. The difference is the
        view, and how much of the station is yours.
      </StepHeading>
      <MissionsGate
        missions={missions}
        skeleton={{ count: 3, className: "h-28", gridClassName: "flex flex-col gap-xs" }}
      >
        {(list) => {
          const mission = list.find((candidate) => candidate.id === missionId);
          return mission ? (
            <CabinOptions mission={mission} selected={selected} onSelect={onSelect} />
          ) : (
            <p className="text-ink-muted">Choose a departure first to see its cabins.</p>
          );
        }}
      </MissionsGate>
    </div>
  );
}
