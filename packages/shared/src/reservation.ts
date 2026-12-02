import { z } from 'zod'
import { isValidIsoDate, ageAt } from './age'
import { CABIN_SLUGS } from './cabins'

export const MIN_GUEST_AGE = 18
export const MAX_GUEST_AGE = 80

export const guestSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  dateOfBirth: z.string().refine(isValidIsoDate, 'Enter a valid date (YYYY-MM-DD)'),
})

export const contactSchema = z.object({
  email: z.string().trim().email().max(254),
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number')),
  country: z.string().regex(/^[A-Z]{2}$/, 'Use a 2-letter country code'),
  notes: z.string().max(500).optional(),
  consent: z.literal(true, { error: 'Consent is required' }),
})

export const reservationInputSchema = z.object({
  missionId: z.string().uuid(),
  cabin: z.enum(CABIN_SLUGS),
  guests: z.array(guestSchema).min(1).max(2),
  contact: contactSchema,
  website: z.string().max(0).optional(),
})

export type Guest = z.infer<typeof guestSchema>
export type Contact = z.infer<typeof contactSchema>
export type ReservationInput = z.infer<typeof reservationInputSchema>

/** Reservation schema that also enforces guest age 18-80 (inclusive) at departure. */
export function makeReservationSchema(departureDate: string) {
  if (!isValidIsoDate(departureDate)) {
    throw new Error(`Invalid departureDate (expected YYYY-MM-DD): ${departureDate}`)
  }
  return reservationInputSchema.superRefine((input, ctx) => {
    input.guests.forEach((guest, i) => {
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
  })
}
