import { describe, expect, test } from "vitest";
import { generateReference, REFERENCE_ALPHABET } from "../reference.js";

describe("generateReference", () => {
  test("reference matches format", () => {
    expect(generateReference()).toMatch(/^VO-31-[A-HJKMNP-Z2-9]{6}$/);
  });

  test("alphabet excludes ambiguous characters", () => {
    expect(REFERENCE_ALPHABET).toBe("ABCDEFGHJKMNPQRSTUVWXYZ23456789");
  });

  test("uses the injected random source", () => {
    expect(generateReference(() => 0)).toBe("VO-31-AAAAAA");
    expect(generateReference(() => 0.999999)).toBe("VO-31-999999");
  });

  test("produces varied codes by default", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateReference()));
    expect(codes.size).toBeGreaterThan(45);
  });
});
