import { MAX_GUEST_AGE, MIN_GUEST_AGE } from "@veyra/shared";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { cn } from "../../../lib/cn";
import type { DetailsValues } from "./detailsForm";
import { Field } from "./Field";
import { controlClass, describedBy } from "./fieldA11y";

interface GuestCountProps {
  count: number;
  onChange: (count: 1 | 2) => void;
}

const segment = cn(
  "relative flex min-h-10 cursor-pointer items-center justify-center rounded-pill px-m whitespace-nowrap text-step--1",
  "text-ink-muted transition-colors duration-(--duration-feedback) ease-out-quint hover:text-ink",
  "has-checked:bg-ink has-checked:text-space",
  "has-focus-visible:outline-1 has-focus-visible:outline-offset-4 has-focus-visible:outline-sunrise",
);

/** Segmented 1 / 2 guest switch backed by native radios. */
export function GuestCount({ count, onChange }: GuestCountProps) {
  return (
    <div className="flex flex-col gap-2xs">
      <p id="reserve-guest-count" className="text-step--1 text-ink-muted">
        Travelling
      </p>
      <div
        role="radiogroup"
        aria-labelledby="reserve-guest-count"
        className="flex w-fit gap-1 rounded-pill border border-line p-1"
      >
        {([1, 2] as const).map((n) => (
          <label key={n} className={segment}>
            <input
              type="radio"
              name="guest-count"
              value={n}
              checked={count === n}
              onChange={() => onChange(n)}
              className="sr-only"
            />
            {n === 1 ? "1 guest" : "2 guests"}
          </label>
        ))}
      </div>
    </div>
  );
}

interface GuestFieldsProps {
  index: number;
  register: UseFormRegister<DetailsValues>;
  errors: FieldErrors<DetailsValues>;
  dob: { min: string; max: string };
}

/** Name and date of birth for one guest, grouped under "Guest N". */
export function GuestFields({ index, register, errors, dob }: GuestFieldsProps) {
  const nameId = `reserve-guest-${index}-name`;
  const dobId = `reserve-guest-${index}-dob`;
  const guestErrors = errors.guests?.[index];
  const nameError = guestErrors?.fullName?.message;
  const dobError = guestErrors?.dateOfBirth?.message;

  return (
    <fieldset className="flex min-w-0 flex-col gap-s border-t border-line pt-m">
      <legend className="float-left mb-s w-full display-type-sm text-step-2 text-ink">
        Guest {index + 1}
        {index === 0 && (
          <span className="ml-xs align-middle font-sans text-step--1 text-ink-faint">
            Lead guest
          </span>
        )}
      </legend>
      <div className="grid gap-s sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Field id={nameId} label="Full name" hint="As shown on your passport" error={nameError}>
          <input
            id={nameId}
            type="text"
            autoComplete={index === 0 ? "name" : "off"}
            className={controlClass}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={describedBy(nameId, { hint: true, error: !!nameError })}
            {...register(`guests.${index}.fullName`)}
          />
        </Field>
        <Field
          id={dobId}
          label="Date of birth"
          hint={`Aged ${MIN_GUEST_AGE}–${MAX_GUEST_AGE} on departure day`}
          error={dobError}
        >
          <input
            id={dobId}
            type="date"
            min={dob.min}
            max={dob.max}
            autoComplete={index === 0 ? "bday" : "off"}
            className={cn(controlClass, "tabular-nums")}
            aria-invalid={dobError ? true : undefined}
            aria-describedby={describedBy(dobId, { hint: true, error: !!dobError })}
            {...register(`guests.${index}.dateOfBirth`)}
          />
        </Field>
      </div>
    </fieldset>
  );
}
