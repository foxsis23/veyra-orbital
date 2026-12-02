import {
  CABIN_SLUGS,
  type CabinAvailabilityDTO,
  type CabinSlug,
  type Contact,
  guestDetailsSchema,
  type Guest,
  type MissionDTO,
  type ReservationCreatedDTO,
} from "@veyra/shared";
import type { ApiError } from "../../lib/api";

export const STEPS = [
  { id: "date", label: "Date" },
  { id: "cabin", label: "Cabin" },
  { id: "guests", label: "Guests" },
  { id: "review", label: "Review" },
] as const;

export type Step = 0 | 1 | 2 | 3;
export type FlowStatus = "idle" | "submitting" | "error" | "success";

export interface FlowState {
  step: Step;
  missionId?: string;
  cabin?: CabinSlug;
  guests: Guest[];
  contact: Partial<Contact>;
  idempotencyKey: string;
  status: FlowStatus;
  error?: ApiError;
  result?: ReservationCreatedDTO;
}

export type FlowAction =
  | { type: "selectMission"; mission: MissionDTO }
  | { type: "selectCabin"; cabin: CabinAvailabilityDTO }
  | { type: "saveDetails"; guests: Guest[]; contact: Partial<Contact> }
  | { type: "goTo"; step: Step }
  | { type: "submitStart" }
  | { type: "submitSuccess"; result: ReservationCreatedDTO }
  | { type: "submitError"; error: ApiError }
  /** Re-check the selection against freshly loaded availability. */
  | { type: "reconcile"; missions: readonly MissionDTO[] };

/** Cabins at or below this count read as "Few cabins left". */
export const LOW_AVAILABILITY = 5;

export function isCabinSlug(value: unknown): value is CabinSlug {
  return typeof value === "string" && (CABIN_SLUGS as readonly string[]).includes(value);
}

export function isStep(value: unknown): value is Step {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

export function isMissionSoldOut(mission: MissionDTO): boolean {
  return mission.cabins.every((cabin) => cabin.remaining <= 0);
}

function cabinAvailable(mission: MissionDTO, slug: CabinSlug | undefined): boolean {
  return mission.cabins.some((cabin) => cabin.slug === slug && cabin.remaining > 0);
}

/** RFC 4122 v4 id. `randomUUID` needs a secure context; fall back for plain-http hosts. */
function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createInitialState(tier?: string): FlowState {
  return {
    step: 0,
    cabin: isCabinSlug(tier) ? tier : undefined,
    guests: [],
    contact: {},
    idempotencyKey: newIdempotencyKey(),
    status: "idle",
  };
}

/** Whether `step` has what it needs to move past it. */
export function isStepComplete(state: FlowState, step: Step): boolean {
  switch (step) {
    case 0:
      return state.missionId !== undefined;
    case 1:
      return state.cabin !== undefined;
    case 2:
      // Drafts are saved as the visitor types; only a complete, well-formed set counts.
      return guestDetailsSchema.safeParse({ guests: state.guests, contact: state.contact }).success;
    case 3:
      return false;
  }
}

/** A step is reachable when every step before it is complete. */
export function canReach(state: FlowState, target: Step): boolean {
  for (let step = 0; step < target; step += 1) {
    if (!isStepComplete(state, step as Step)) return false;
  }
  return true;
}

/** Lower `step` to the furthest step the selection actually supports (e.g. restored data). */
export function clampStep(state: FlowState): FlowState {
  let step = state.step;
  while (step > 0 && !canReach(state, step)) step = (step - 1) as Step;
  return step === state.step ? state : { ...state, step };
}

const DETAIL_FIELD = /^(guests|contact)(\.|$)/;

/** The step whose inputs can fix a failed submission, or undefined to stay put (retryable). */
export function stepForError(error: ApiError): Step | undefined {
  if (error.code === "SOLD_OUT") return 1;
  if (error.code !== "INVALID" || !error.fields) return undefined;
  const keys = Object.keys(error.fields);
  if (keys.includes("missionId")) return 0;
  if (keys.includes("cabin")) return 1;
  if (keys.some((key) => DETAIL_FIELD.test(key))) return 2;
  return undefined;
}

function reconcile(state: FlowState, missions: readonly MissionDTO[]): FlowState {
  if (state.missionId === undefined) return state;
  const mission = missions.find((candidate) => candidate.id === state.missionId);
  if (!mission || isMissionSoldOut(mission)) {
    return { ...state, missionId: undefined, step: 0 };
  }
  if (state.cabin !== undefined && !cabinAvailable(mission, state.cabin)) {
    return { ...state, cabin: undefined, step: Math.min(state.step, 1) as Step };
  }
  return state;
}

export function flowReducer(state: FlowState, action: FlowAction): FlowState {
  // Hold the selection steady while a submission is in flight.
  if (
    state.status === "submitting" &&
    action.type !== "submitSuccess" &&
    action.type !== "submitError"
  ) {
    return state;
  }

  switch (action.type) {
    case "selectMission": {
      const { mission } = action;
      if (isMissionSoldOut(mission)) return state;
      const cabin = cabinAvailable(mission, state.cabin) ? state.cabin : undefined;
      return { ...state, missionId: mission.id, cabin };
    }
    case "selectCabin":
      if (action.cabin.remaining <= 0) return state;
      return { ...state, cabin: action.cabin.slug };
    case "saveDetails":
      return { ...state, guests: action.guests, contact: action.contact };
    case "goTo": {
      if (action.step === state.step) return state;
      // Back is always allowed; forward only through completed steps.
      if (action.step > state.step && !canReach(state, action.step)) return state;
      // Moving on means the visitor has seen the error and acted on it.
      const cleared = state.status === "error" ? { status: "idle" as const, error: undefined } : {};
      return { ...state, ...cleared, step: action.step };
    }
    case "submitStart":
      return { ...state, status: "submitting", error: undefined };
    case "submitSuccess":
      return { ...state, status: "success", error: undefined, result: action.result };
    case "submitError":
      return {
        ...state,
        status: "error",
        error: action.error,
        step: stepForError(action.error) ?? state.step,
      };
    case "reconcile":
      return reconcile(state, action.missions);
  }
}
