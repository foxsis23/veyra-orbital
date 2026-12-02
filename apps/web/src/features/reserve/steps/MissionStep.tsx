import type { MissionDTO } from "@veyra/shared";
import { Availability } from "../Availability";
import { isMissionSoldOut } from "../flowReducer";
import { formatDate, nightsBetween } from "../format";
import { OptionCard } from "../OptionCard";
import { StepHeading } from "../StepHeading";
import { MissionsGate } from "../MissionsGate";
import type { MissionsState } from "../useMissions";

const HEADING_ID = "reserve-step-mission";

interface MissionStepProps {
  missions: MissionsState & { retry: () => void };
  selectedId?: string;
  onSelect: (mission: MissionDTO) => void;
  autoFocus: boolean;
}

function lowestPrice(mission: MissionDTO): number | undefined {
  const open = mission.cabins.filter((cabin) => cabin.remaining > 0);
  return open.length > 0 ? Math.min(...open.map((cabin) => cabin.priceFrom)) : undefined;
}

function MissionOption({
  mission,
  checked,
  onSelect,
}: {
  mission: MissionDTO;
  checked: boolean;
  onSelect: () => void;
}) {
  const soldOut = isMissionSoldOut(mission);
  const remaining = mission.cabins.reduce((sum, cabin) => sum + Math.max(cabin.remaining, 0), 0);
  const nights = nightsBetween(mission.departureDate, mission.returnDate);

  return (
    <OptionCard
      name="mission"
      value={mission.id}
      checked={checked}
      disabled={soldOut}
      onSelect={onSelect}
    >
      <span className="eyebrow pr-8 text-ink-faint tabular-nums">{mission.code}</span>
      <span className="mt-s font-display text-step-2 leading-heading tracking-heading text-ink">
        {formatDate(mission.departureDate)}
      </span>
      <span className="mt-2xs text-step--1 text-ink-muted">
        {nights} nights &middot; returns {formatDate(mission.returnDate)}
      </span>
      <span className="mt-m border-t border-line pt-xs">
        <Availability remaining={remaining} priceFrom={lowestPrice(mission)} />
      </span>
    </OptionCard>
  );
}

export function MissionStep({ missions, selectedId, onSelect, autoFocus }: MissionStepProps) {
  return (
    <div className="flex flex-col gap-l">
      <StepHeading id={HEADING_ID} index={0} title="Choose your departure" autoFocus={autoFocus}>
        Departures run through 2031, each a week in low Earth orbit. Launch windows are fixed;
        cabins are held for you once you confirm.
      </StepHeading>
      <MissionsGate
        missions={missions}
        skeleton={{
          count: 4,
          className: "h-44",
          gridClassName: "grid gap-xs sm:grid-cols-2",
        }}
      >
        {(list) =>
          list.length === 0 ? (
            <p className="text-ink-muted">No departures are open right now. Check back soon.</p>
          ) : (
            <div
              role="radiogroup"
              aria-labelledby={HEADING_ID}
              className="grid gap-xs sm:grid-cols-2"
            >
              {list.map((mission) => (
                <MissionOption
                  key={mission.id}
                  mission={mission}
                  checked={mission.id === selectedId}
                  onSelect={() => onSelect(mission)}
                />
              ))}
            </div>
          )
        }
      </MissionsGate>
    </div>
  );
}
