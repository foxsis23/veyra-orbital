import type { CabinSlug, Contact, Guest, MissionDTO } from "@veyra/shared";
import type { ReactNode } from "react";
import { countryName } from "../details/countries";
import type { Step } from "../flowReducer";
import { formatPrice } from "../../../lib/format";
import { formatDate, nightsBetween } from "../format";
import { StepHeading } from "../StepHeading";

const HEADING_ID = "reserve-step-review";

interface ReviewStepProps {
  mission: MissionDTO;
  cabin?: CabinSlug;
  guests: readonly Guest[];
  contact: Partial<Contact>;
  autoFocus: boolean;
  /** Edits are locked while the reservation is being sent. */
  disabled: boolean;
  onEdit: (step: Step) => void;
}

interface BlockProps {
  title: string;
  /** Completes the edit button's accessible name: "Edit <editLabel>". */
  editLabel: string;
  onEdit: () => void;
  disabled: boolean;
  children: ReactNode;
}

function Block({ title, editLabel, onEdit, disabled, children }: BlockProps) {
  return (
    <div className="grid gap-xs border-t border-line py-m first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:gap-m">
      <h3 className="eyebrow pt-1 text-ink-faint">{title}</h3>
      <div className="flex min-w-0 flex-col gap-3xs text-ink">{children}</div>
      <button
        type="button"
        onClick={onEdit}
        disabled={disabled}
        aria-label={`Edit ${editLabel}`}
        className="justify-self-start text-step--1 text-ink-muted underline decoration-line-strong underline-offset-4 transition-colors duration-(--duration-feedback) hover:text-ink hover:decoration-ink disabled:pointer-events-none disabled:opacity-40 sm:self-start sm:justify-self-end sm:pt-1"
      >
        Edit
      </button>
    </div>
  );
}

const Muted = ({ children }: { children: ReactNode }) => (
  <span className="text-step--1 text-ink-muted">{children}</span>
);

/** Read-only summary of every choice, with a way back to each step. */
export function ReviewStep({
  mission,
  cabin: cabinSlug,
  guests,
  contact,
  autoFocus,
  disabled,
  onEdit,
}: ReviewStepProps) {
  const cabin = mission.cabins.find((candidate) => candidate.slug === cabinSlug);
  const nights = nightsBetween(mission.departureDate, mission.returnDate);

  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-l">
      <StepHeading id={HEADING_ID} index={3} title="Review and confirm" autoFocus={autoFocus}>
        Take a moment with the details. Confirming holds your cabin; nothing is charged today.
      </StepHeading>

      <div className="flex flex-col rounded-card border border-line p-m">
        <Block title="Departure" editLabel="date" onEdit={() => onEdit(0)} disabled={disabled}>
          <span className="display-type-sm text-step-2">
            {formatDate(mission.departureDate)} &ndash; {formatDate(mission.returnDate)}
          </span>
          <Muted>
            <span className="tabular-nums">
              {mission.code} &middot; {nights} nights in orbit
            </span>
          </Muted>
        </Block>
        <Block title="Cabin" editLabel="cabin" onEdit={() => onEdit(1)} disabled={disabled}>
          <span className="display-type-sm text-step-2">{cabin?.name ?? "Not chosen"}</span>
          {cabin && (
            <Muted>
              <span className="tabular-nums">from {formatPrice(cabin.priceFrom)}</span>
            </Muted>
          )}
        </Block>
        <Block title="Guests" editLabel="guests" onEdit={() => onEdit(2)} disabled={disabled}>
          <ul className="flex flex-col gap-2xs">
            {guests.map((guest, index) => (
              <li key={index} className="flex flex-col">
                <span>{guest.fullName}</span>
                <Muted>Born {formatDate(guest.dateOfBirth)}</Muted>
              </li>
            ))}
          </ul>
        </Block>
        <Block
          title="Lead contact"
          editLabel="contact"
          onEdit={() => onEdit(2)}
          disabled={disabled}
        >
          <span className="break-words">{contact.email}</span>
          <Muted>
            <span className="tabular-nums">{contact.phone}</span> &middot;{" "}
            {countryName(contact.country)}
          </Muted>
          {contact.notes && (
            <p className="mt-2xs text-step--1 whitespace-pre-line text-ink-muted">
              &ldquo;{contact.notes}&rdquo;
            </p>
          )}
        </Block>
      </div>
    </section>
  );
}
