import type { Contact, Guest } from "@veyra/shared";
import { clampStep, isCabinSlug, isStep, type FlowState } from "./flowReducer";

export const STORAGE_KEY = "veyra.reserve";
const VERSION = 1;

/** What survives a refresh: everything except transient submission state. */
type PersistedState = Omit<FlowState, "status" | "error" | "result">;

interface Envelope {
  v: typeof VERSION;
  state: PersistedState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGuest(value: unknown): value is Guest {
  return (
    isRecord(value) && typeof value.fullName === "string" && typeof value.dateOfBirth === "string"
  );
}

const CONTACT_STRING_FIELDS = ["email", "phone", "country", "notes"] as const;

function isPartialContact(value: unknown): value is Partial<Contact> {
  if (!isRecord(value)) return false;
  const stringsOk = CONTACT_STRING_FIELDS.every(
    (field) => value[field] === undefined || typeof value[field] === "string",
  );
  return stringsOk && (value.consent === undefined || value.consent === true);
}

function parseState(value: unknown): PersistedState | null {
  if (!isRecord(value)) return null;
  const { step, missionId, cabin, guests, contact, idempotencyKey } = value;
  if (!isStep(step)) return null;
  if (missionId !== undefined && typeof missionId !== "string") return null;
  if (cabin !== undefined && !isCabinSlug(cabin)) return null;
  if (!Array.isArray(guests) || !guests.every(isGuest)) return null;
  if (!isPartialContact(contact)) return null;
  if (typeof idempotencyKey !== "string" || idempotencyKey.length === 0) return null;
  return { step, missionId, cabin, guests, contact, idempotencyKey };
}

/** Restored flow, or null when absent, unreadable or from another version. */
export function loadPersisted(): FlowState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.v !== VERSION) return null;
    const state = parseState(parsed.state);
    // A well-formed payload can still claim a step its data can't support.
    return state ? clampStep({ ...state, status: "idle" }) : null;
  } catch {
    return null;
  }
}

export function savePersisted(state: FlowState): void {
  const { step, missionId, cabin, guests, contact, idempotencyKey } = state;
  const envelope: Envelope = {
    v: VERSION,
    state: { step, missionId, cabin, guests, contact, idempotencyKey },
  };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Storage full or blocked (private mode): the flow still works, it just won't survive a refresh.
  }
}

export function clearPersisted(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
