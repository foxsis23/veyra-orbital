import { z } from 'zod'
import { isValidIsoDate, ageAt } from './age'
import { CABIN_SLUGS } from './cabins'

export const MIN_GUEST_AGE = 18
export const MAX_GUEST_AGE = 80

export const guestSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Enter at least 2 characters')
    .max(80, 'Use 80 characters or fewer'),
  dateOfBirth: z.string().refine(isValidIsoDate, 'Enter a valid date of birth'),
})

export const contactSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(254, 'Use 254 characters or fewer'),
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number')),
  country: z.string().regex(/^[A-Z]{2}$/, 'Select your country'),
  notes: z.string().max(500, 'Keep notes to 500 characters').optional(),
  consent: z.literal(true, { error: 'Please confirm to continue' }),
})

const guestsSchema = z.array(guestSchema).min(1).max(2)
/** Honeypot: humans never see it, so anything typed here is a bot. */
const honeypotSchema = z.string().max(0).optional()

export const reservationInputSchema = z.object({
  missionId: z.string().uuid(),
  cabin: z.enum(CABIN_SLUGS),
  guests: guestsSchema,
  contact: contactSchema,
  website: honeypotSchema,
})

/**
 * The guest-details step: who is travelling and how to reach the lead guest.
 * The honeypot is left to the server so a bot gets no client-side hint.
 */
export const guestDetailsSchema = z.object({
  guests: guestsSchema,
  contact: contactSchema,
})

export type Guest = z.infer<typeof guestSchema>
export type Contact = z.infer<typeof contactSchema>
export type ReservationInput = z.infer<typeof reservationInputSchema>

export type GuestDetails = z.infer<typeof guestDetailsSchema>
/** What a details form holds before parsing (e.g. a phone with spaces). */
export type GuestDetailsInput = z.input<typeof guestDetailsSchema>

function assertDepartureDate(departureDate: string): void {
  if (!isValidIsoDate(departureDate)) {
    throw new Error(`Invalid departureDate (expected YYYY-MM-DD): ${departureDate}`)
  }
}

/** Adds an issue on `guests.<i>.dateOfBirth` for every guest outside 18-80 at departure. */
function checkGuestAges(
  guests: readonly Guest[],
  departureDate: string,
  ctx: z.RefinementCtx,
): void {
  guests.forEach((guest, i) => {
    // Malformed DOBs are already reported by guestSchema.
    if (!isValidIsoDate(guest.dateOfBirth)) return
    const age = ageAt(guest.dateOfBirth, departureDate)
    if (age < MIN_GUEST_AGE || age > MAX_GUEST_AGE) {
      ctx.addIssue({
        code: 'custom',
        path: ['guests', i, 'dateOfBirth'],
        message: `Guests must be ${MIN_GUEST_AGE}-${MAX_GUEST_AGE} years old at departure`,
      })
    }
  })
}

/** Reservation schema that also enforces guest age 18-80 (inclusive) at departure. */
export function makeReservationSchema(departureDate: string) {
  assertDepartureDate(departureDate)
  return reservationInputSchema.superRefine((input, ctx) =>
    checkGuestAges(input.guests, departureDate, ctx),
  )
}

/** Guest-details schema with the same age-at-departure rule, for the client form. */
export function makeGuestDetailsSchema(departureDate: string) {
  assertDepartureDate(departureDate)
  return guestDetailsSchema.superRefine((input, ctx) =>
    checkGuestAges(input.guests, departureDate, ctx),
  )
}
