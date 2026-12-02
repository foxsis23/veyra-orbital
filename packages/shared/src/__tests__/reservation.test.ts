import { describe, expect, test } from 'vitest'
import { makeGuestDetailsSchema, makeReservationSchema, reservationInputSchema } from '../reservation'

const MISSION = '8f14e45f-ceea-4e67-a5a1-0b7d9a1c2d3e'

interface Opts {
  dob?: string
  guests?: unknown[]
  cabin?: string
  website?: string
  phone?: string
  consent?: boolean
  country?: string
}

function valid(o: Opts = {}) {
  return {
    missionId: MISSION,
    cabin: o.cabin ?? 'orbit',
    guests: o.guests ?? [{ fullName: 'Ada Lovelace', dateOfBirth: o.dob ?? '1985-01-01' }],
    contact: {
      email: 'ada@example.com',
      phone: o.phone ?? '+44 20 7946 0958',
      country: o.country ?? 'GB',
      consent: o.consent ?? true,
    },
    ...(o.website !== undefined ? { website: o.website } : {}),
  }
}

describe('makeReservationSchema', () => {
  const s = makeReservationSchema('2031-06-15')

  test('age is evaluated at departure date', () => {
    expect(s.safeParse(valid({ dob: '2013-06-15' })).success).toBe(true)
    expect(s.safeParse(valid({ dob: '2013-06-16' })).success).toBe(false)
    expect(s.safeParse(valid({ dob: '1950-06-15' })).success).toBe(false)
    expect(s.safeParse(valid({ dob: '1950-06-16' })).success).toBe(true)
  })

  test('age error path is guests.<i>.dateOfBirth', () => {
    const r = s.safeParse(
      valid({
        guests: [
          { fullName: 'Ada Lovelace', dateOfBirth: '1985-01-01' },
          { fullName: 'Kid Lovelace', dateOfBirth: '2020-01-01' },
        ],
      }),
    )
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error.issues.map((i) => i.path)).toContainEqual(['guests', 1, 'dateOfBirth'])
    }
  })
})

describe('makeReservationSchema robustness', () => {
  const s = makeReservationSchema('2031-06-15')

  test.each(['abc', ''])('malformed dob %j fails without throwing', (dob) => {
    expect(() => s.safeParse(valid({ dob }))).not.toThrow()
    expect(s.safeParse(valid({ dob })).success).toBe(false)
  })

  test('malformed departureDate throws at construction', () => {
    expect(() => makeReservationSchema('nope')).toThrow(/departureDate/)
    expect(() => makeReservationSchema('2031-02-30')).toThrow()
  })

  test('guest 0 failing age while guest 1 passes reports only guest 0', () => {
    const r = s.safeParse(
      valid({
        guests: [
          { fullName: 'Kid Lovelace', dateOfBirth: '2020-01-01' },
          { fullName: 'Ada Lovelace', dateOfBirth: '1985-01-01' },
        ],
      }),
    )
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.path)).toEqual([['guests', 0, 'dateOfBirth']])
  })

  test('honeypot absent or empty both pass', () => {
    expect(s.safeParse(valid()).success).toBe(true)
    expect(s.safeParse(valid({ website: '' })).success).toBe(true)
  })
})

describe('reservationInputSchema', () => {
  test('rejects 0 or 3 guests', () => {
    const g = { fullName: 'Ada Lovelace', dateOfBirth: '1985-01-01' }
    expect(reservationInputSchema.safeParse(valid({ guests: [] })).success).toBe(false)
    expect(reservationInputSchema.safeParse(valid({ guests: [g, g, g] })).success).toBe(false)
    expect(reservationInputSchema.safeParse(valid({ guests: [g, g] })).success).toBe(true)
  })

  test('rejects non-empty honeypot', () => {
    expect(reservationInputSchema.safeParse(valid({ website: 'x' })).success).toBe(false)
    expect(reservationInputSchema.safeParse(valid({ website: '' })).success).toBe(true)
  })

  test('normalises phone with spaces', () => {
    const r = reservationInputSchema.safeParse(valid())
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.contact.phone).toBe('+442079460958')
    expect(reservationInputSchema.safeParse(valid({ phone: '123' })).success).toBe(false)
    expect(reservationInputSchema.safeParse(valid({ phone: '+44-20-7946-0958' })).success).toBe(true)
  })

  test('consent must be true', () => {
    expect(reservationInputSchema.safeParse(valid({ consent: false })).success).toBe(false)
  })

  test('unknown cabin slug fails', () => {
    expect(reservationInputSchema.safeParse(valid({ cabin: 'deluxe' })).success).toBe(false)
  })

  test('country must be 2 uppercase letters', () => {
    expect(reservationInputSchema.safeParse(valid({ country: 'gb' })).success).toBe(false)
    expect(reservationInputSchema.safeParse(valid({ country: 'GBR' })).success).toBe(false)
  })

  test('guest name length 2-80', () => {
    const mk = (fullName: string) =>
      reservationInputSchema.safeParse(valid({ guests: [{ fullName, dateOfBirth: '1985-01-01' }] })).success
    expect(mk('A')).toBe(false)
    expect(mk('A'.repeat(81))).toBe(false)
    expect(mk('A'.repeat(80))).toBe(true)
  })

  test('rejects invalid calendar dates and long notes', () => {
    expect(
      reservationInputSchema.safeParse(
        valid({ guests: [{ fullName: 'Ada Lovelace', dateOfBirth: '1985-02-30' }] }),
      ).success,
    ).toBe(false)
    const v = valid()
    expect(
      reservationInputSchema.safeParse({ ...v, contact: { ...v.contact, notes: 'x'.repeat(501) } }).success,
    ).toBe(false)
  })
})

describe('makeGuestDetailsSchema', () => {
  const s = makeGuestDetailsSchema('2031-06-15')
  const details = (dob = '1985-01-01') => {
    const { guests, contact } = valid({ dob })
    return { guests, contact }
  }

  test('accepts the guests and contact portion of a valid reservation', () => {
    expect(s.safeParse(details()).success).toBe(true)
  })

  test('runs the age-at-departure rule', () => {
    const r = s.safeParse(details('2013-06-16'))
    expect(r.success).toBe(false)
    if (!r.success)
      expect(r.error.issues.map((i) => i.path)).toContainEqual(['guests', 0, 'dateOfBirth'])
  })


  test('uses readable messages', () => {
    const r = s.safeParse({
      guests: [{ fullName: 'A', dateOfBirth: '' }],
      contact: { email: 'nope', phone: '12', country: '', consent: false },
    })
    expect(r.success).toBe(false)
    if (!r.success) {
      const byPath = Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]))
      expect(byPath['guests.0.fullName']).toBe('Enter at least 2 characters')
      expect(byPath['guests.0.dateOfBirth']).toBe('Enter a valid date of birth')
      expect(byPath['contact.email']).toBe('Enter a valid email address')
      expect(byPath['contact.phone']).toBe('Enter a valid phone number')
      expect(byPath['contact.country']).toBe('Select your country')
      expect(byPath['contact.consent']).toBe('Please confirm to continue')
    }
  })

  test('throws on an invalid departure date', () => {
    expect(() => makeGuestDetailsSchema('nope')).toThrow()
  })
})
