import { Button } from "../../components/ui/Button";
import { DETAILS_FORM_ID } from "./details/detailsForm";
import { isStepComplete, type FlowState, type Step } from "./flowReducer";

const NEXT_HINT: Partial<Record<Step, string>> = {
  0: "Select a departure to continue",
  1: "Select a cabin to continue",
};
const AVAILABILITY_HINT = "Waiting for live availability";
const HINT_ID = "reserve-next-hint";

interface ActionBarProps {
  state: FlowState;
  /** Missions loaded and the selection reconciled against them. */
  availabilityTrusted: boolean;
  /** The review step can be confirmed (its mission is loaded). */
  canConfirm: boolean;
  /** Submission has been pending long enough to suspect a cold start. */
  slow: boolean;
  onBack: () => void;
  onNext: () => void;
  onConfirm: () => void;
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="size-4 motion-safe:animate-spin"
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
      <path
        d="M14.5 8A6.5 6.5 0 0 0 8 1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function statusText(state: FlowState, slow: boolean): string {
  if (state.status !== "submitting") return "";
  return slow ? "Connecting to mission control…" : "Sending your reservation…";
}

function ConfirmControl({
  state,
  canConfirm,
  slow,
  onConfirm,
}: Pick<ActionBarProps, "state" | "canConfirm" | "slow" | "onConfirm">) {
  const busy = state.status === "submitting";
  return (
    <div className="flex flex-col-reverse items-end sm:flex-row sm:items-center">
      {/* Always mounted so screen readers pick up changes (role="status" is polite). */}
      <p
        role="status"
        aria-label="Submission status"
        className="mt-2xs text-right text-step--1 text-ink-muted empty:mt-0 sm:mt-0 sm:mr-s sm:empty:mr-0"
      >
        {statusText(state, slow)}
      </p>
      <Button onClick={onConfirm} disabled={busy || !canConfirm} aria-busy={busy || undefined}>
        {busy ? (
          <span className="inline-flex items-center gap-xs">
            <Spinner />
            Confirm reservation
          </span>
        ) : (
          "Confirm reservation"
        )}
      </Button>
    </div>
  );
}

function ContinueControl({
  state,
  availabilityTrusted,
  onNext,
}: Pick<ActionBarProps, "state" | "availabilityTrusted" | "onNext">) {
  const { step } = state;
  const busy = state.status === "submitting";

  // Details are validated by their form on submit, so Continue stays live there.
  if (step === 2) {
    return (
      <Button arrow type="submit" form={DETAILS_FORM_ID} disabled={busy}>
        Continue
      </Button>
    );
  }

  // Date and cabin choices only count once checked against live availability.
  const waitingForAvailability = step <= 1 && !availabilityTrusted;
  const complete = isStepComplete(state, step);
  const canContinue = complete && !busy && !waitingForAvailability;
  const hint = canContinue
    ? undefined
    : complete && waitingForAvailability
      ? AVAILABILITY_HINT
      : NEXT_HINT[step];

  return (
    <div className="flex flex-col-reverse items-end gap-2xs sm:flex-row sm:items-center sm:gap-s">
      {hint && (
        <p id={HINT_ID} className="text-right text-step--1 text-ink-faint">
          {hint}
        </p>
      )}
      <Button
        arrow
        onClick={onNext}
        disabled={!canContinue}
        aria-describedby={hint ? HINT_ID : undefined}
      >
        Continue
      </Button>
    </div>
  );
}

/** Back on the left; Continue (or Confirm on the review step) on the right. */
export function ActionBar(props: ActionBarProps) {
  const { state, onBack } = props;
  const busy = state.status === "submitting";
  const primary = state.step === 3 ? <ConfirmControl {...props} /> : <ContinueControl {...props} />;

  return (
    <div className="flex flex-wrap items-center justify-between gap-s border-t border-line pt-m">
      {state.step > 0 ? (
        <Button variant="ghost" onClick={onBack} disabled={busy}>
          Back
        </Button>
      ) : (
        <span aria-hidden="true" />
      )}
      {primary}
    </div>
  );
}
