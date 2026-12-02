import { describe, expect, test } from 'vitest'
import { ageAt } from '../age'

describe('ageAt', () => {
  test('handles birthday not yet reached', () => {
    expect(ageAt('2013-06-15', '2031-06-14')).toBe(17)
    expect(ageAt('2013-06-15', '2031-06-15')).toBe(18)
  })
  test('handles leap-day birthdays', () => {
    expect(ageAt('2000-02-29', '2031-02-28')).toBe(30)
    expect(ageAt('2000-02-29', '2031-03-01')).toBe(31)
  })
  test('month earlier in year', () => {
    expect(ageAt('1990-12-31', '2031-01-01')).toBe(40)
  })
})
