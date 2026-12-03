import type { MissionDTO } from "@veyra/shared";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { SLOW_SUBMIT_MS } from "./useSubmitReservation";

export type MissionsState =
  | { status: "loading"; slow: boolean }
  | { status: "error"; error: ApiError }
  | { status: "ready"; missions: MissionDTO[] };

/** A cold free-tier API host can take 30-60 s to wake; keep trying this long. */
export const MISSIONS_RETRY_BUDGET_MS = 75_000;
const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 8_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  console.error("Unexpected error loading missions", error);
  return new ApiError(0, "UNKNOWN", "Something went wrong loading departures.");
}

function isRetryable(error: ApiError): boolean {
  return error.code === "TIMEOUT" || error.code === "NETWORK" || RETRYABLE_STATUSES.has(error.status);
}

function backoffMs(failures: number): number {
  return Math.min(RETRY_BASE_MS * 2 ** (failures - 1), RETRY_MAX_MS);
}

/**
 * Departures from the API. Transient failures (timeout, network, 502/503/504)
 * retry with backoff until the budget is spent, then surface the error card.
 * Unmounting or a manual retry cancels any pending attempt.
 */
export function useMissions() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<MissionsState>({ status: "loading", slow: false });

  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();
    let failures = 0;

    const slowTimer = setTimeout(() => {
      if (!active) return;
      setState((s) => (s.status === "loading" ? { status: "loading", slow: true } : s));
    }, SLOW_SUBMIT_MS);

    const fail = (error: ApiError) => {
      clearTimeout(slowTimer);
      setState({ status: "error", error });
    };

    const load = () => {
      api.getMissions().then(
        (missions: unknown) => {
          if (!active) return;
          clearTimeout(slowTimer);
          // The response is external data: anything but a list is a failed load, not a crash.
          if (Array.isArray(missions)) setState({ status: "ready", missions });
          else setState({ status: "error", error: toApiError(new TypeError("missions not a list")) });
        },
        (raw: unknown) => {
          if (!active) return;
          const error = toApiError(raw);
          failures += 1;
          const delay = backoffMs(failures);
          const elapsed = Date.now() - startedAt;
          if (!isRetryable(error) || elapsed + delay >= MISSIONS_RETRY_BUDGET_MS) {
            fail(error);
            return;
          }
          retryTimer = setTimeout(load, delay);
        },
      );
    };
    load();

    return () => {
      active = false;
      clearTimeout(slowTimer);
      clearTimeout(retryTimer);
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading", slow: false });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry } as const;
}
