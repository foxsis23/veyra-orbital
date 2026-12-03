import type { CabinAvailabilityDTO, MissionDTO } from "@veyra/shared";
import { AnimatePresence, m } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { EASE_IN_OUT_QUART, EASE_OUT_EXPO, useReducedMotion } from "../../lib/motion";
import { ActionBar } from "./ActionBar";
import { ConfirmationScreen } from "./ConfirmationScreen";
import type { DetailsDraft } from "./details/detailsForm";
import { flowReducer, type Step } from "./flowReducer";
import { MissionsGate } from "./MissionsGate";
import { Stepper } from "./Stepper";
import { CabinStep } from "./steps/CabinStep";
import { DetailsStep } from "./steps/DetailsStep";
import { MissionStep } from "./steps/MissionStep";
import { ReviewStep } from "./steps/ReviewStep";
import { SubmissionBanner } from "./SubmissionBanner";
import { SummaryDisclosure, SummaryPanel } from "./Summary";
import { useMissions } from "./useMissions";
import { useReservationFlow } from "./useReservationFlow";
import { useSubmitReservation } from "./useSubmitReservation";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

const stepMotion = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.22, ease: EASE_IN_OUT_QUART } },
} as const;

const PAGE_CLASS = "container-page pt-[calc(var(--spacing-header)+var(--spacing-xl))] pb-2xl";
const GATE_SKELETON = { count: 2, className: "h-40", gridClassName: "flex flex-col gap-s" };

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

function MissingMission() {
  return <p className="text-ink-muted">Choose a departure first to continue.</p>;
}

export function ReservePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, dispatch, saveDraftNow } = useReservationFlow(
    searchParams.get("tier") ?? undefined,
  );
  const missions = useMissions();
  // Focus follows step changes the visitor makes, never the initial render.
  const [navigated, setNavigated] = useState(false);
  // Saved details failed the final pre-submit check: show their errors on arrival.
  const [recheckDetails, setRecheckDetails] = useState(false);
  // Honeypot value from the details form (never persisted, never shown).
  const honeypot = useRef("");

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

  const goTo = useCallback(
    (step: Step) => {
      setNavigated(true);
      setRecheckDetails(false);
      dispatch({ type: "goTo", step });
    },
    [dispatch],
  );
  const selectMission = (next: MissionDTO) => dispatch({ type: "selectMission", mission: next });
  const selectCabin = (cabin: CabinAvailabilityDTO) => dispatch({ type: "selectCabin", cabin });
  const saveDraft = useCallback(
    (draft: DetailsDraft) => saveDraftNow(draft.guests, draft.contact),
    [saveDraftNow],
  );
  const continueFromDetails = (details: DetailsDraft, honeypotValue: string) => {
    honeypot.current = honeypotValue;
    dispatch({ type: "saveDetails", ...details });
    goTo(3);
  };

  const readHoneypot = useCallback(() => honeypot.current, []);
  const backToDetails = useCallback(() => {
    goTo(2);
    setRecheckDetails(true);
  }, [goTo]);
  const { submit, slow } = useSubmitReservation({
    state,
    mission,
    dispatch,
    honeypot: readHoneypot,
    onInvalidDetails: backToDetails,
    // The cabin is gone: refresh availability so the cabin step shows the truth.
    onSoldOut: missions.retry,
  });
  useDocumentTitle(state.status === "success" ? "Reservation received" : "Reserve a seat");

  if (state.status === "success" && state.result) {
    return (
      <div className={PAGE_CLASS}>
        <ConfirmationScreen result={state.result} mission={mission} email={state.contact.email} />
      </div>
    );
  }

  const submissionError = state.status === "error" ? state.error : undefined;
  const banner = submissionError && (
    <SubmissionBanner error={submissionError} onRetry={() => void submit()} />
  );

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
        return (
          <MissionsGate missions={missions} skeleton={GATE_SKELETON}>
            {() =>
              mission ? (
                <DetailsStep
                  mission={mission}
                  guests={state.guests}
                  contact={state.contact}
                  serverFields={submissionError?.fields}
                  validateOnMount={recheckDetails}
                  autoFocus={navigated}
                  onDraft={saveDraft}
                  onContinue={continueFromDetails}
                />
              ) : (
                <MissingMission />
              )
            }
          </MissionsGate>
        );
      case 3:
        return (
          <MissionsGate missions={missions} skeleton={GATE_SKELETON}>
            {() =>
              mission ? (
                <ReviewStep
                  mission={mission}
                  cabin={state.cabin}
                  guests={state.guests}
                  contact={state.contact}
                  autoFocus={navigated}
                  disabled={state.status === "submitting"}
                  onEdit={goTo}
                />
              ) : (
                <MissingMission />
              )
            }
          </MissionsGate>
        );
    }
  })();

  return (
    <div className={PAGE_CLASS}>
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
          {/* Errors that moved the visitor sit above the step they need to fix. */}
          {state.step !== 3 && banner}
          <StepTransition step={state.step}>{stepBody}</StepTransition>
          <SummaryDisclosure state={state} mission={mission} className="lg:hidden" />
          {state.step === 3 && banner}
          <ActionBar
            state={state}
            availabilityTrusted={availabilityTrusted}
            canConfirm={mission !== undefined}
            slow={slow}
            onBack={() => goTo((state.step - 1) as Step)}
            onNext={() => goTo((state.step + 1) as Step)}
            onConfirm={() => void submit()}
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
