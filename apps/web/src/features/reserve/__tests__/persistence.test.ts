import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialState } from "../flowReducer";
import { clearPersisted, loadPersisted, savePersisted, STORAGE_KEY } from "../persistence";

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("persistence", () => {
  it("round-trips the flow without transient submission state", () => {
    const state = { ...createInitialState("orbit"), status: "submitting" as const };
    savePersisted(state);
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as {
      v: number;
      state: Record<string, unknown>;
    };
    expect(raw.v).toBe(1);
    expect(raw.state).not.toHaveProperty("status");
    expect(loadPersisted()).toEqual({ ...state, status: "idle" });
  });

  it.each([
    ["not json", "{"],
    ["wrong version", JSON.stringify({ v: 2, state: createInitialState() })],
    ["bad step", JSON.stringify({ v: 1, state: { ...createInitialState(), step: 7 } })],
    ["bad cabin", JSON.stringify({ v: 1, state: { ...createInitialState(), cabin: "deluxe" } })],
    ["no key", JSON.stringify({ v: 1, state: { ...createInitialState(), idempotencyKey: "" } })],
    [
      "bad guests",
      JSON.stringify({ v: 1, state: { ...createInitialState(), guests: [{ fullName: 1 }] } }),
    ],
  ])("discards a payload with %s", (_label, raw) => {
    sessionStorage.setItem(STORAGE_KEY, raw);
    expect(loadPersisted()).toBeNull();
  });

  it("clamps a restored step that its data cannot reach", () => {
    const stranded = { ...createInitialState(), step: 3 };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state: stranded }));
    expect(loadPersisted()?.step).toBe(0);

    const noCabin = { ...createInitialState(), missionId: "m-1", step: 2 };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state: noCabin }));
    expect(loadPersisted()?.step).toBe(1);
  });

  it("survives storage that throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(loadPersisted()).toBeNull();
    expect(() => savePersisted(createInitialState())).not.toThrow();
    expect(() => clearPersisted()).not.toThrow();
  });
});
