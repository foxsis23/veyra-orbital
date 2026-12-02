import type { Contact, Guest, GuestDetails, GuestDetailsInput } from "@veyra/shared";
import type { DeepPartial, DefaultValues, Path } from "react-hook-form";

export type DetailsValues = GuestDetailsInput;
export type DetailsFieldPath = Path<DetailsValues>;

export const DETAILS_FORM_ID = "reserve-details";
export const MAX_GUESTS = 2;
export const NOTES_MAX = 500;
/** How long typing pauses before the draft is saved for a refresh. */
export const DRAFT_DELAY_MS = 400;

export const EMPTY_GUEST: Guest = { fullName: "", dateOfBirth: "" };

export interface DetailsDraft {
  guests: Guest[];
  contact: Partial<Contact>;
}

/** Form defaults from the saved flow; always at least one (blank) guest. */
export function toDefaultValues(guests: readonly Guest[], contact: Partial<Contact>) {
  const values: DefaultValues<DetailsValues> = {
    guests: guests.length > 0 ? guests.slice(0, MAX_GUESTS) : [EMPTY_GUEST],
    contact: {
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      country: contact.country ?? "",
      notes: contact.notes ?? "",
      consent: contact.consent,
    },
  };
  return values;
}

/** Unvalidated form values, shaped for sessionStorage (consent only ever stored as `true`). */
export function toDraft(values: DeepPartial<DetailsValues>): DetailsDraft {
  const guests = (values.guests ?? []).map((guest) => ({
    fullName: guest?.fullName ?? "",
    dateOfBirth: guest?.dateOfBirth ?? "",
  }));
  const contact = values.contact ?? {};
  return {
    guests,
    contact: {
      email: contact.email,
      phone: contact.phone,
      country: contact.country,
      notes: contact.notes,
      consent: contact.consent === true ? true : undefined,
    },
  };
}

/** Parsed details as stored for submission: an empty note is no note. */
export function toSavedDetails(details: GuestDetails): DetailsDraft {
  const { notes, ...contact } = details.contact;
  return {
    guests: details.guests,
    contact: notes && notes.trim().length > 0 ? { ...contact, notes } : contact,
  };
}

const INPUT_PATH =
  /^(guests\.[01]\.(fullName|dateOfBirth)|contact\.(email|phone|country|notes|consent))$/;

/** Whether a server field key names an input on the details step. */
export function isDetailsInputPath(key: string): boolean {
  return INPUT_PATH.test(key);
}

/** Every input path in on-screen order, for focusing the first server error. */
export function fieldOrder(guestCount: number): DetailsFieldPath[] {
  const guests = Array.from({ length: guestCount }, (_, i) => [
    `guests.${i}.fullName` as const,
    `guests.${i}.dateOfBirth` as const,
  ]).flat();
  return [
    ...guests,
    "contact.email",
    "contact.phone",
    "contact.country",
    "contact.notes",
    "contact.consent",
  ];
}

/** Native date-picker bounds: oldest and youngest birth dates allowed for a departure. */
export function dobBounds(
  departureDate: string,
  minAge: number,
  maxAge: number,
): { min: string; max: string } {
  const [y, m, d] = departureDate.split("-").map(Number) as [number, number, number];
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return {
    // Turning maxAge + 1 on departure day is too old; the day after that birth date is fine.
    min: iso(new Date(Date.UTC(y - maxAge - 1, m - 1, d + 1))),
    max: iso(new Date(Date.UTC(y - minAge, m - 1, d))),
  };
}
