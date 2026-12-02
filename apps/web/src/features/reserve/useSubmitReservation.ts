import { makeReservationSchema, type MissionDTO, type ReservationInput } from "@veyra/shared";
import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { api, ApiError } from "../../lib/api";
import type { FlowAction, FlowState } from "./flowReducer";

/** After this long the request is probably waking a cold API host; say so. */
export const SLOW_SUBMIT_MS = 2_000;

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  console.error("Unexpected error creating reservation", error);
  return new ApiError(0, "UNKNOWN", "Something went wrong sending your reservation.");
}

/** The saved flow as a request body, or null when it no longer passes the shared schema. */
export function buildReservationInput(
  state: FlowState,
  mission: MissionDTO,
  honeypot: string,
): ReservationInput | null {
  const parsed = makeReservationSchema(mission.departureDate).safeParse({
    missionId: state.missionId,
    cabin: state.cabin,
    guests: state.guests,
    contact: state.contact,
  });
  return parsed.success ? { ...parsed.data, website: honeypot } : null;
}

interface SubmitOptions {
  state: FlowState;
  mission: MissionDTO | undefined;
  dispatch: Dispatch<FlowAction>;
  /** Read at send time; filled only by bots. */
  honeypot: () => string;
  /** Saved details fail the final check (e.g. the departure changed): send the visitor back. */
  onInvalidDetails: () => void;
  onSoldOut: () => void;
}

/**
 * Sends the reservation with the flow's idempotency key, so a retry after a
 * lost response can never book twice. A ref lock stops a double click from
 * starting a second request before the reducer's `submitting` state renders.
 */
export function useSubmitReservation({
  state,
  mission,
  dispatch,
  honeypot,
  onInvalidDetails,
  onSoldOut,
}: SubmitOptions) {
  const inFlight = useRef(false);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [slow, setSlow] = useState(false);

  useEffect(() => () => clearTimeout(slowTimer.current), []);

  const submit = useCallback(async () => {
    if (inFlight.current || !mission) return;
    const input = buildReservationInput(state, mission, honeypot());
    if (!input) {
      onInvalidDetails();
      return;
    }

    inFlight.current = true;
    dispatch({ type: "submitStart" });
    setSlow(false);
    slowTimer.current = setTimeout(() => setSlow(true), SLOW_SUBMIT_MS);
    try {
      const result = await api.createReservation(input, state.idempotencyKey);
      dispatch({ type: "submitSuccess", result });
    } catch (error: unknown) {
      const apiError = toApiError(error);
      dispatch({ type: "submitError", error: apiError });
      if (apiError.code === "SOLD_OUT") onSoldOut();
    } finally {
      clearTimeout(slowTimer.current);
      setSlow(false);
      inFlight.current = false;
    }
  }, [state, mission, dispatch, honeypot, onInvalidDetails, onSoldOut]);

  return { submit, slow } as const;
}
