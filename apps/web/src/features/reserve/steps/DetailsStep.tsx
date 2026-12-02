import { zodResolver } from "@hookform/resolvers/zod";
import {
  makeGuestDetailsSchema,
  MAX_GUEST_AGE,
  MIN_GUEST_AGE,
  type Contact,
  type Guest,
  type GuestDetails,
  type MissionDTO,
} from "@veyra/shared";
import { useEffect, useMemo, useRef } from "react";
import { useFieldArray, useForm, type UseFormWatch } from "react-hook-form";
import { ContactFields } from "../details/ContactFields";
import {
  DETAILS_FORM_ID,
  dobBounds,
  DRAFT_DELAY_MS,
  EMPTY_GUEST,
  fieldOrder,
  toDefaultValues,
  toDraft,
  toSavedDetails,
  type DetailsDraft,
  type DetailsFieldPath,
  type DetailsValues,
} from "../details/detailsForm";
import { formatDate } from "../format";
import { GuestCount, GuestFields } from "../details/GuestFields";
import { StepHeading } from "../StepHeading";

const HEADING_ID = "reserve-step-guests";

interface DetailsStepProps {
  mission: MissionDTO;
  guests: readonly Guest[];
  contact: Partial<Contact>;
  /** Field errors from a rejected submission, applied once on mount. */
  serverFields?: Readonly<Record<string, string>>;
  /** Validate straight away (saved details failed the final check before submitting). */
  validateOnMount?: boolean;
  autoFocus: boolean;
  onDraft: (draft: DetailsDraft) => void;
  onContinue: (details: DetailsDraft, honeypot: string) => void;
}

/** Saves a draft shortly after typing stops, and flushes it on unmount or page hide. */
function useDraftAutosave(
  watch: UseFormWatch<DetailsValues>,
  onDraft: (draft: DetailsDraft) => void,
) {
  const onDraftRef = useRef(onDraft);
  const cancelRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    onDraftRef.current = onDraft;
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: DetailsDraft | undefined;
    const flush = () => {
      clearTimeout(timer);
      if (pending) onDraftRef.current(pending);
      pending = undefined;
    };
    cancelRef.current = () => {
      clearTimeout(timer);
      pending = undefined;
    };
    const subscription = watch((values) => {
      pending = toDraft(values);
      clearTimeout(timer);
      timer = setTimeout(flush, DRAFT_DELAY_MS);
    });
    // A refresh or tab close skips unmount; save what was typed in the last moments.
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      subscription.unsubscribe();
      flush();
    };
  }, [watch]);

  return cancelRef;
}

export function DetailsStep({
  mission,
  guests,
  contact,
  serverFields,
  validateOnMount = false,
  autoFocus,
  onDraft,
  onContinue,
}: DetailsStepProps) {
  const schema = useMemo(() => makeGuestDetailsSchema(mission.departureDate), [mission]);
  const form = useForm<DetailsValues, unknown, GuestDetails>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: toDefaultValues(guests, contact),
  });
  const { register, control, handleSubmit, watch, setError, setFocus, trigger, formState } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "guests" });
  const honeypotRef = useRef<HTMLInputElement>(null);
  const cancelDraft = useDraftAutosave(watch, onDraft);
  const dob = dobBounds(mission.departureDate, MIN_GUEST_AGE, MAX_GUEST_AGE);

  // Server errors and the pre-submit recheck arrive with the step, so apply them once.
  const mountCheck = useRef({ serverFields, validateOnMount, count: fields.length });
  useEffect(() => {
    const { serverFields: initial, validateOnMount: recheck, count } = mountCheck.current;
    if (initial) {
      const names = fieldOrder(count).filter((name) => name in initial);
      names.forEach((name: DetailsFieldPath) =>
        setError(name, { type: "server", message: initial[name] }),
      );
      if (names[0]) setFocus(names[0]);
    } else if (recheck) {
      void trigger(undefined, { shouldFocus: true });
    }
  }, [setError, setFocus, trigger]);

  const setGuestCount = (count: 1 | 2) => {
    if (count === fields.length) return;
    if (count === 2) append(EMPTY_GUEST, { shouldFocus: false });
    else remove(1);
  };

  const onValid = (details: GuestDetails) => {
    cancelDraft.current();
    onContinue(toSavedDetails(details), honeypotRef.current?.value ?? "");
  };

  return (
    <div className="flex flex-col gap-l">
      <StepHeading id={HEADING_ID} index={2} title="Who is travelling" autoFocus={autoFocus}>
        Departing {formatDate(mission.departureDate)}. Names as they appear on each passport; we use
        them for launch manifests and nothing else.
      </StepHeading>

      <form
        id={DETAILS_FORM_ID}
        aria-labelledby={HEADING_ID}
        noValidate
        onSubmit={(event) => void handleSubmit(onValid)(event)}
        className="relative flex flex-col gap-l"
      >
        <GuestCount count={fields.length} onChange={setGuestCount} />
        {fields.map((field, index) => (
          <GuestFields
            key={field.id}
            index={index}
            register={register}
            errors={formState.errors}
            dob={dob}
          />
        ))}
        <ContactFields register={register} control={control} errors={formState.errors} />

        {/*
          Honeypot: hidden from people and assistive tech; bots that fill it are rejected
          server-side. The name is deliberately meaningless so autofill never fills it;
          its value is sent as `website`.
        */}
        <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
          <label htmlFor="reserve-vo-hp">Leave this field empty</label>
          <input
            ref={honeypotRef}
            id="reserve-vo-hp"
            name="vo_hp"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>
      </form>
    </div>
  );
}
