const priceFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** Whole US dollars, e.g. "$1,250,000". Shared by the landing cabins and the reserve flow. */
export function formatPrice(amount: number): string {
  return priceFormat.format(amount);
}
