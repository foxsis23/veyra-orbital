const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const priceFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const DAY_MS = 86_400_000;

/** `YYYY-MM-DD` as a UTC midnight, so the calendar date never shifts with the visitor's zone. */
function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** "18 January 2031" */
export function formatDate(iso: string): string {
  return dateFormat.format(parseIsoDate(iso));
}

/** "$1,250,000" */
export function formatPrice(amount: number): string {
  return priceFormat.format(amount);
}

export function nightsBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / DAY_MS);
}
