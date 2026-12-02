import type { MissionDTO } from "@veyra/shared";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";

export type MissionsState =
  | { status: "loading" }
  | { status: "error"; error: ApiError }
  | { status: "ready"; missions: MissionDTO[] };

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  console.error("Unexpected error loading missions", error);
  return new ApiError(0, "UNKNOWN", "Something went wrong loading departures.");
}

/** Departures from the API, with a retry that re-enters the loading state. */
export function useMissions() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<MissionsState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    api.getMissions().then(
      (missions: unknown) => {
        if (!active) return;
        // The response is external data: anything but a list is a failed load, not a crash.
        if (Array.isArray(missions)) setState({ status: "ready", missions });
        else setState({ status: "error", error: toApiError(new TypeError("missions not a list")) });
      },
      (error: unknown) => active && setState({ status: "error", error: toApiError(error) }),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry } as const;
}
