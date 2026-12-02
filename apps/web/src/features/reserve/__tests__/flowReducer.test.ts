import { describe, expect, it } from "vitest";
import { ApiError } from "../../../lib/api";
import {
  clampStep,
  createInitialState,
  flowReducer,
  isStepComplete,
  type FlowState,
} from "../flowReducer";
import { MISSION_NO_ORBIT, MISSION_OPEN, MISSION_SOLD_OUT, MISSIONS } from "./fixtures";

function withMission(state: FlowState = createInitialState()): FlowState {
  return flowReducer(state, { type: "selectMission", mission: MISSION_OPEN });
}

const orbitOf = (mission = MISSION_OPEN) => mission.cabins.find((c) => c.slug === "orbit")!;

describe("createInitialState", () => {
  it("starts on step 0, idle, with an idempotency key", () => {
    const state = createInitialState();
    expect(state).toMatchObject({ step: 0, guests: [], contact: {}, status: "idle" });
    expect(state.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(createInitialState().idempotencyKey).not.toBe(state.idempotencyKey);
  });

  it("preselects a valid tier and ignores anything else", () => {
    expect(createInitialState("zenith").cabin).toBe("zenith");
    expect(createInitialState("deluxe").cabin).toBeUndefined();
    expect(createInitialState("").cabin).toBeUndefined();
    expect(createInitialState("__proto__").cabin).toBeUndefined();
  });
});

describe("flowReducer", () => {
  it("selectMission keeps a preselected cabin that is still available", () => {
    const state = withMission(createInitialState("orbit"));
    expect(state.missionId).toBe(MISSION_OPEN.id);
    expect(state.cabin).toBe("orbit");
  });

  it("selectMission clears the cabin when it is sold out on the new mission", () => {
    const state = flowReducer(createInitialState("orbit"), {
      type: "selectMission",
      mission: MISSION_NO_ORBIT,
    });
    expect(state.missionId).toBe(MISSION_NO_ORBIT.id);
    expect(state.cabin).toBeUndefined();
  });

  it("selectMission ignores a fully booked mission", () => {
    const start = createInitialState();
    expect(flowReducer(start, { type: "selectMission", mission: MISSION_SOLD_OUT })).toBe(start);
  });

  it("selectCabin sets an available cabin and ignores a sold-out one", () => {
    const state = flowReducer(withMission(), { type: "selectCabin", cabin: orbitOf() });
    expect(state.cabin).toBe("orbit");
    const noOrbit = flowReducer(createInitialState(), {
      type: "selectMission",
      mission: MISSION_NO_ORBIT,
    });
    expect(flowReducer(noOrbit, { type: "selectCabin", cabin: orbitOf(MISSION_NO_ORBIT) })).toBe(
      noOrbit,
    );
  });

  it("goTo only moves forward through completed steps", () => {
    const start = createInitialState();
    expect(flowReducer(start, { type: "goTo", step: 1 })).toBe(start);

    const onCabin = flowReducer(withMission(), { type: "goTo", step: 1 });
    expect(onCabin.step).toBe(1);
    expect(flowReducer(onCabin, { type: "goTo", step: 2 })).toBe(onCabin);

    const withCabin = flowReducer(onCabin, { type: "selectCabin", cabin: orbitOf() });
    const onGuests = flowReducer(withCabin, { type: "goTo", step: 2 });
    expect(onGuests.step).toBe(2);
    // Cannot skip the details step.
    expect(flowReducer(onGuests, { type: "goTo", step: 3 })).toBe(onGuests);
    // Going back is always allowed.
    expect(flowReducer(onGuests, { type: "goTo", step: 0 }).step).toBe(0);
  });

  it("goTo always allows going back, even from an inconsistent step", () => {
    const stranded: FlowState = { ...createInitialState(), step: 3 };
    expect(flowReducer(stranded, { type: "goTo", step: 2 }).step).toBe(2);
    expect(flowReducer(stranded, { type: "goTo", step: 0 }).step).toBe(0);
  });

  it("clampStep lowers a step to the highest one the data can reach", () => {
    const blank = createInitialState();
    expect(clampStep({ ...blank, step: 3 }).step).toBe(0);
    const mission = withMission(blank);
    expect(clampStep({ ...mission, step: 2 }).step).toBe(1);
    const cabin = flowReducer(mission, { type: "selectCabin", cabin: orbitOf() });
    expect(clampStep({ ...cabin, step: 3 }).step).toBe(2);
    const onCabin = { ...cabin, step: 1 as const };
    expect(clampStep(onCabin)).toBe(onCabin);
  });

  it("saveDetails stores guests and contact", () => {
    const guests = [{ fullName: "Ada Lovelace", dateOfBirth: "1990-12-10" }];
    const state = flowReducer(createInitialState(), {
      type: "saveDetails",
      guests,
      contact: { email: "ada@example.com" },
    });
    expect(state.guests).toEqual(guests);
    expect(state.contact).toEqual({ email: "ada@example.com" });
  });

  it("guest details only count as complete when they pass the shared schema", () => {
    const guests = [{ fullName: "Ada Lovelace", dateOfBirth: "1990-12-10" }];
    const partial = flowReducer(createInitialState(), {
      type: "saveDetails",
      guests,
      contact: { email: "ada@example.com" },
    });
    expect(isStepComplete(partial, 2)).toBe(false);
    const complete = flowReducer(partial, { type: "saveDetails", guests, contact: CONTACT });
    expect(isStepComplete(complete, 2)).toBe(true);
    const blankSecond = flowReducer(complete, {
      type: "saveDetails",
      guests: [...guests, { fullName: "", dateOfBirth: "" }],
      contact: CONTACT,
    });
    expect(isStepComplete(blankSecond, 2)).toBe(false);
  });

  it("submitError routes the visitor to the step that can fix it", () => {
    const onReview: FlowState = { ...readyForReview(), status: "submitting" };
    const fail = (error: ApiError) => flowReducer(onReview, { type: "submitError", error });

    const detail = fail(
      new ApiError(422, "INVALID", "Check", { "guests.0.dateOfBirth": "Too young" }),
    );
    expect(detail).toMatchObject({ step: 2, status: "error" });
    expect(fail(new ApiError(422, "INVALID", "Check", { missionId: "Gone" })).step).toBe(0);
    expect(fail(new ApiError(422, "INVALID", "Check", { cabin: "Bad" })).step).toBe(1);
    expect(fail(new ApiError(409, "SOLD_OUT", "Sold out")).step).toBe(1);
    expect(fail(new ApiError(0, "NETWORK", "offline")).step).toBe(3);
    expect(fail(new ApiError(429, "RATE_LIMITED", "Slow down")).step).toBe(3);
    expect(fail(new ApiError(422, "INVALID", "Check")).step).toBe(3);
  });

  it("navigating clears a submission error", () => {
    const failed = flowReducer(
      { ...readyForReview(), status: "submitting" },
      { type: "submitError", error: new ApiError(409, "SOLD_OUT", "Sold out") },
    );
    const back = flowReducer(failed, { type: "goTo", step: 0 });
    expect(back).toMatchObject({ step: 0, status: "idle", error: undefined });
  });

  it("tracks submission status", () => {
    const start = createInitialState();
    const submitting = flowReducer(start, { type: "submitStart" });
    expect(submitting.status).toBe("submitting");
    expect(flowReducer(submitting, { type: "submitStart" })).toBe(submitting);
    expect(flowReducer(submitting, { type: "goTo", step: 0 })).toBe(submitting);

    const error = new ApiError(0, "NETWORK", "offline");
    const failed = flowReducer(submitting, { type: "submitError", error });
    expect(failed).toMatchObject({ status: "error", error });

    const retry = flowReducer(failed, { type: "submitStart" });
    expect(retry.status).toBe("submitting");
    expect(retry.error).toBeUndefined();

    const result = {
      reference: "VO-31-ABCDEF",
      missionCode: "VO-031",
      cabin: "orbit" as const,
      departureDate: "2031-01-18",
    };
    expect(flowReducer(retry, { type: "submitSuccess", result })).toMatchObject({
      status: "success",
      result,
    });
  });

  it("reconcile drops a mission that disappeared or sold out", () => {
    const onCabin = flowReducer(withMission(createInitialState("orbit")), {
      type: "goTo",
      step: 1,
    });
    const gone = flowReducer(onCabin, { type: "reconcile", missions: [MISSION_NO_ORBIT] });
    expect(gone).toMatchObject({ step: 0, missionId: undefined, cabin: "orbit" });

    const soldOut = { ...MISSION_OPEN, cabins: MISSION_SOLD_OUT.cabins };
    const nowFull = flowReducer(onCabin, { type: "reconcile", missions: [soldOut] });
    expect(nowFull).toMatchObject({ step: 0, missionId: undefined });
  });

  it("reconcile clears a cabin that sold out and steps back to it", () => {
    const onGuests = flowReducer(
      flowReducer(withMission(createInitialState("orbit")), { type: "goTo", step: 1 }),
      { type: "goTo", step: 2 },
    );
    const updated = { ...MISSION_OPEN, cabins: MISSION_NO_ORBIT.cabins };
    const next = flowReducer(onGuests, { type: "reconcile", missions: [updated] });
    expect(next).toMatchObject({ step: 1, missionId: MISSION_OPEN.id, cabin: undefined });
  });

  it("reconcile is a no-op when everything is still available", () => {
    const state = withMission(createInitialState("orbit"));
    expect(flowReducer(state, { type: "reconcile", missions: MISSIONS })).toBe(state);
  });
});

const CONTACT = {
  email: "ada@example.com",
  phone: "+44 20 7946 0958",
  country: "GB",
  consent: true as const,
};

function readyForReview(): FlowState {
  return {
    ...createInitialState(),
    missionId: MISSION_OPEN.id,
    cabin: "orbit",
    guests: [{ fullName: "Ada Lovelace", dateOfBirth: "1990-12-10" }],
    contact: CONTACT,
    step: 3,
  };
}
