import type { CabinAvailabilityDTO, MissionDTO } from "@veyra/shared";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { Button } from "../../components/ui/Button";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { EASE_IN_OUT_QUART, EASE_OUT_EXPO, useReducedMotion } from "../../lib/motion";
import { flowReducer, isStepComplete, type FlowState, type Step } from "./flowReducer";
import { Stepper } from "./Stepper";
import { CabinStep } from "./steps/CabinStep";
import { MissionStep } from "./steps/MissionStep";
import { StepPlaceholder } from "./steps/StepPlaceholder";
import { SummaryDisclosure, SummaryPanel } from "./Summary";
import { useMissions } from "./useMissions";
import { useReservationFlow } from "./useReservationFlow";

const NEXT_HINT: Partial<Record<Step, string>> = {
  0: "Select a departure to continue",
  1: "Select a cabin to continue",
};
const AVAILABILITY_HINT = "Waiting for live availability";

const stepMotion = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.22, ease: EASE_IN_OUT_QUART } },
} as const;

function StepTransition({ step, children }: { step: Step; children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return <div key={step}>{children}</div>;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div key={step} {...stepMotion}>
        {children}
      </m.div>
    </AnimatePresence>
  );
}

function ActionBar({
  state,
  availabilityTrusted,
  onBack,
  onNext,
}: {
  state: FlowState;
  /** Missions loaded and the selection reconciled against them. */
  availabilityTrusted: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  const { step } = state;
  const busy = state.status === "submitting";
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
    <div className="flex flex-wrap items-center justify-between gap-s border-t border-line pt-m">
      {step > 0 ? (
        <Button variant="ghost" onClick={onBack} disabled={busy}>
          Back
        </Button>
      ) : (
        <span aria-hidden="true" />
      )}
      {step < 3 && (
        <div className="flex flex-col-reverse items-end gap-2xs sm:flex-row sm:items-center sm:gap-s">
          {hint && (
            <p id="reserve-next-hint" className="text-right text-step--1 text-ink-faint">
              {hint}
            </p>
          )}
          <Button
            arrow
            onClick={onNext}
            disabled={!canContinue}
            aria-describedby={hint ? "reserve-next-hint" : undefined}
          >
            Continue
          </Button>
        </div>
      )}
    </div>
  );
}

export function ReservePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, dispatch } = useReservationFlow(searchParams.get("tier") ?? undefined);
  const missions = useMissions();
  // Focus follows step changes the visitor makes, never the initial render.
  const [navigated, setNavigated] = useState(false);

  // The tier is consumed once; leaving it in the URL would re-apply it on refresh.
  useEffect(() => {
    if (!searchParams.has("tier")) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("tier");
        return next;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  const loaded = missions.status === "ready" ? missions.missions : undefined;
  useEffect(() => {
    if (loaded) dispatch({ type: "reconcile", missions: loaded });
  }, [loaded, dispatch]);

  // Pure check: true only when reconciling against the loaded missions would change nothing.
  const availabilityTrusted =
    loaded !== undefined && flowReducer(state, { type: "reconcile", missions: loaded }) === state;

  const mission = loaded?.find((candidate) => candidate.id === state.missionId);

  const goTo = (step: Step) => {
    setNavigated(true);
    dispatch({ type: "goTo", step });
  };
  const selectMission = (next: MissionDTO) => dispatch({ type: "selectMission", mission: next });
  const selectCabin = (cabin: CabinAvailabilityDTO) => dispatch({ type: "selectCabin", cabin });

  const stepBody = (() => {
    switch (state.step) {
      case 0:
        return (
          <MissionStep
            missions={missions}
            selectedId={state.missionId}
            onSelect={selectMission}
            autoFocus={navigated}
          />
        );
      case 1:
        return (
          <CabinStep
            missions={missions}
            missionId={state.missionId}
            selected={state.cabin}
            onSelect={selectCabin}
            autoFocus={navigated}
          />
        );
      case 2:
        return <StepPlaceholder index={2} title="Who is travelling" autoFocus={navigated} />;
      case 3:
        return <StepPlaceholder index={3} title="Review and confirm" autoFocus={navigated} />;
    }
  })();

  return (
    <div className="container-page pt-[calc(var(--spacing-header)+var(--spacing-xl))] pb-2xl">
      <header className="flex flex-col gap-s">
        <SectionLabel>Reservations</SectionLabel>
        <h1 className="display-type text-step-5">Reserve a seat</h1>
      </header>

      <Stepper
        current={state.step}
        onGoTo={goTo}
        disabled={state.status === "submitting"}
        className="mt-xl"
      />

      <div className="mt-xl grid gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-2xl">
        <div className="flex min-w-0 flex-col gap-l">
          <StepTransition step={state.step}>{stepBody}</StepTransition>
          <SummaryDisclosure state={state} mission={mission} className="lg:hidden" />
          <ActionBar
            state={state}
            availabilityTrusted={availabilityTrusted}
            onBack={() => goTo((state.step - 1) as Step)}
            onNext={() => goTo((state.step + 1) as Step)}
          />
        </div>
        <div className="hidden lg:block">
          <SummaryPanel
            state={state}
            mission={mission}
            className="sticky top-[calc(var(--spacing-header)+var(--spacing-m))]"
          />
        </div>
      </div>
    </div>
  );
}
