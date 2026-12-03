import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import { useWatch } from "react-hook-form";
import { cn } from "../../../lib/cn";
import { countryOptions } from "./countries";
import { NOTES_MAX, type DetailsValues } from "./detailsForm";
import { Field, FieldError } from "./Field";
import { controlClass, describedBy } from "./fieldA11y";

interface ContactFieldsProps {
  register: UseFormRegister<DetailsValues>;
  control: Control<DetailsValues>;
  errors: FieldErrors<DetailsValues>;
}

const IDS = {
  email: "reserve-email",
  phone: "reserve-phone",
  country: "reserve-country",
  notes: "reserve-notes",
  consent: "reserve-consent",
} as const;

function NotesField({ register, control, errors }: ContactFieldsProps) {
  const notes = useWatch({ control, name: "contact.notes" }) ?? "";
  const error = errors.contact?.notes?.message;
  const over = notes.length > NOTES_MAX;
  return (
    <Field
      id={IDS.notes}
      label={
        <>
          Notes <span className="text-ink-faint">(optional)</span>
        </>
      }
      hint={
        <span className={cn("tabular-nums", over && "text-sunrise")}>
          {notes.length} / {NOTES_MAX}
        </span>
      }
      error={error}
      className="sm:col-span-2"
    >
      <textarea
        id={IDS.notes}
        rows={3}
        placeholder="Dietary needs, a celebration on board, anything we should know"
        className={cn(controlClass, "min-h-28 resize-y")}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(IDS.notes, { hint: true, error: !!error })}
        {...register("contact.notes")}
      />
    </Field>
  );
}

function ConsentField({ register, errors }: Omit<ContactFieldsProps, "control">) {
  const error = errors.contact?.consent?.message;
  return (
    <div className="flex flex-col gap-2xs sm:col-span-2">
      <label htmlFor={IDS.consent} className="flex cursor-pointer items-start gap-xs">
        <input
          id={IDS.consent}
          type="checkbox"
          className="mt-[0.3em] size-4 shrink-0 cursor-pointer accent-sunrise"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(IDS.consent, { error: !!error })}
          {...register("contact.consent")}
        />
        <span className="text-step--1 text-ink-muted">
          I agree to the reservation terms. Nothing is charged today; a VEYRA concierge will contact
          me to arrange medical screening and confirm the booking, and my details are used only for
          this reservation.
        </span>
      </label>
      <FieldError id={IDS.consent} message={error} />
    </div>
  );
}

/** How to reach the lead guest, plus notes and consent. */
export function ContactFields({ register, control, errors }: ContactFieldsProps) {
  const contact = errors.contact;
  const emailError = contact?.email?.message;
  const phoneError = contact?.phone?.message;
  const countryError = contact?.country?.message;

  return (
    <fieldset className="flex min-w-0 flex-col gap-s border-t border-line pt-m">
      <legend className="float-left mb-s w-full display-type-sm text-step-2 text-ink">
        Lead contact
      </legend>
      <div className="grid gap-s sm:grid-cols-2">
        <Field id={IDS.email} label="Email" error={emailError} className="sm:col-span-2">
          <input
            id={IDS.email}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            className={controlClass}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={describedBy(IDS.email, { error: !!emailError })}
            {...register("contact.email")}
          />
        </Field>
        <Field
          id={IDS.phone}
          label="Phone"
          hint="With country code, e.g. +44 20 7946 0958"
          error={phoneError}
        >
          <input
            id={IDS.phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            className={cn(controlClass, "tabular-nums")}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={describedBy(IDS.phone, { hint: true, error: !!phoneError })}
            {...register("contact.phone")}
          />
        </Field>
        <Field id={IDS.country} label="Country of residence" error={countryError}>
          <select
            id={IDS.country}
            autoComplete="country"
            className={cn(controlClass, "cursor-pointer")}
            aria-invalid={countryError ? true : undefined}
            aria-describedby={describedBy(IDS.country, { error: !!countryError })}
            {...register("contact.country")}
          >
            <option value="">Select a country</option>
            {countryOptions().map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <NotesField register={register} control={control} errors={errors} />
        <ConsentField register={register} errors={errors} />
      </div>
    </fieldset>
  );
}
