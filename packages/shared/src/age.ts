const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function parts(date: string): [number, number, number] {
  const m = ISO_DATE.exec(date)
  if (!m) throw new Error(`Invalid date (expected YYYY-MM-DD): ${date}`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

/** True when the string is a real calendar date in YYYY-MM-DD form. */
export function isValidIsoDate(date: string): boolean {
  const m = ISO_DATE.exec(date)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

/** Whole years between dob and `on`, using calendar math (no timezones). */
export function ageAt(dob: string, on: string): number {
  const [by, bm, bd] = parts(dob)
  const [oy, om, od] = parts(on)
  const hadBirthday = om > bm || (om === bm && od >= bd)
  return oy - by - (hadBirthday ? 0 : 1)
}
