import { useEffect, useReducer } from "react";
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

  useEffect(() => {
    if (state.status === "success") clearPersisted();
    else savePersisted(state);
  }, [state]);

  return { state, dispatch } as const;
}
