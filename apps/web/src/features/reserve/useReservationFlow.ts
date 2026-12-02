import type { Contact, Guest } from "@veyra/shared";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { createInitialState, flowReducer, isCabinSlug, type FlowState } from "./flowReducer";
import { clearPersisted, loadPersisted, savePersisted } from "./persistence";

/**
 * Restored flow if one exists. A valid `?tier=` (an explicit CTA choice) wins
 * over a restored cabin and returns the visitor to the cabin step to see it.
 */
function init(initialTier: string | undefined): FlowState {
  const restored = loadPersisted();
  if (!restored) return createInitialState(initialTier);
  if (!isCabinSlug(initialTier)) return restored;
  return {
    ...restored,
    cabin: initialTier,
    step: restored.missionId === undefined ? 0 : 1,
  };
}

/** Reservation flow state, persisted to sessionStorage until it succeeds. */
export function useReservationFlow(initialTier?: string) {
  const [state, dispatch] = useReducer(flowReducer, initialTier, init);

  const latest = useRef(state);

  useEffect(() => {
    latest.current = state;
    if (state.status === "success") clearPersisted();
    else savePersisted(state);
  }, [state]);

  /**
   * Saves a details draft to storage synchronously as well as to state, so a
   * draft flushed while the page is being hidden (refresh, tab close) survives.
   */
  const saveDraftNow = useCallback((guests: Guest[], contact: Partial<Contact>) => {
    const action = { type: "saveDetails", guests, contact } as const;
    const next = flowReducer(latest.current, action);
    if (next !== latest.current) savePersisted(next);
    dispatch(action);
  }, []);

  return { state, dispatch, saveDraftNow } as const;
}
