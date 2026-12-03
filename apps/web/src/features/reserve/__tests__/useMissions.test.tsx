import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../../../lib/api";
import { MISSIONS } from "./fixtures";
import { MISSIONS_RETRY_BUDGET_MS, useMissions } from "../useMissions";

vi.mock("../../../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/api")>();
  return { ...actual, api: { ...actual.api, getMissions: vi.fn() } };
});

const getMissions = vi.mocked(api.getMissions);
const timeout = () => new ApiError(0, "TIMEOUT", "Mission control is taking too long.");

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  getMissions.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useMissions cold-start retry", () => {
  it("retries transient failures, flags slow loading, then succeeds", async () => {
    getMissions
      .mockRejectedValueOnce(timeout())
      .mockRejectedValueOnce(new ApiError(0, "NETWORK", "offline"))
      .mockRejectedValueOnce(new ApiError(503, "UNAVAILABLE", "waking"))
      .mockResolvedValueOnce(MISSIONS);
    const { result } = renderHook(() => useMissions());

    await advance(0);
    expect(result.current.status).toBe("loading");
    expect(getMissions).toHaveBeenCalledTimes(1);

    await advance(2_000);
    expect(result.current).toMatchObject({ status: "loading", slow: true });

    await advance(10_000);
    expect(getMissions).toHaveBeenCalledTimes(4);
    expect(result.current).toMatchObject({ status: "ready", missions: MISSIONS });
  });

  it("does not retry non-transient errors", async () => {
    getMissions.mockRejectedValue(new ApiError(500, "INTERNAL", "boom"));
    const { result } = renderHook(() => useMissions());
    await advance(0);
    expect(result.current.status).toBe("error");
    expect(getMissions).toHaveBeenCalledTimes(1);
  });

  it("gives up after the budget and surfaces the error", async () => {
    getMissions.mockRejectedValue(timeout());
    const { result } = renderHook(() => useMissions());
    await advance(MISSIONS_RETRY_BUDGET_MS - 5_000);
    expect(result.current.status).toBe("loading");
    await advance(10_000);
    expect(result.current).toMatchObject({ status: "error" });
    const calls = getMissions.mock.calls.length;
    await advance(60_000);
    expect(getMissions).toHaveBeenCalledTimes(calls);
  });

  it("cancels pending retries on unmount", async () => {
    getMissions.mockRejectedValue(timeout());
    const { unmount } = renderHook(() => useMissions());
    await advance(0);
    expect(getMissions).toHaveBeenCalledTimes(1);
    unmount();
    await advance(MISSIONS_RETRY_BUDGET_MS);
    expect(getMissions).toHaveBeenCalledTimes(1);
  });
});
