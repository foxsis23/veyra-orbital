/** Number of reverse proxies in front of the API (e.g. the host's load balancer). */
export const DEFAULT_TRUST_PROXY_HOPS = 1;

/**
 * Parses TRUST_PROXY_HOPS. Using a hop count (not `true`) means the client IP is taken from the
 * X-Forwarded-For entry appended by our own proxy, so clients cannot spoof it.
 */
export function parseTrustProxyHops(raw: string | undefined): number {
  const value = raw?.trim();
  if (!value) return DEFAULT_TRUST_PROXY_HOPS;
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid TRUST_PROXY_HOPS: expected a non-negative integer, got "${value}"`);
  }
  return Number(value);
}
