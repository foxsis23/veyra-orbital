import { describe, expect, it } from "vitest";
import { DEFAULT_TRUST_PROXY_HOPS, parseTrustProxyHops } from "../config.js";

describe("parseTrustProxyHops", () => {
  it("defaults to 1 when unset or blank", () => {
    expect(DEFAULT_TRUST_PROXY_HOPS).toBe(1);
    expect(parseTrustProxyHops(undefined)).toBe(1);
    expect(parseTrustProxyHops("  ")).toBe(1);
  });

  it("accepts non-negative integers", () => {
    expect(parseTrustProxyHops("0")).toBe(0);
    expect(parseTrustProxyHops(" 2 ")).toBe(2);
  });

  it.each(["-1", "1.5", "abc", "true", "1e2"])("rejects %s", (raw) => {
    expect(() => parseTrustProxyHops(raw)).toThrow(/TRUST_PROXY_HOPS/);
  });
});
