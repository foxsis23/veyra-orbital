import { randomInt } from "node:crypto";

/** Unambiguous alphabet: no I, L, O, 0 or 1. */
export const REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const REFERENCE_PREFIX = "VO-31-";
const CODE_LENGTH = 6;

/**
 * Generates a human-readable reservation reference, e.g. `VO-31-K7QX2M`.
 * @param rand optional source of floats in [0, 1) for deterministic tests;
 *   defaults to `crypto.randomInt`.
 */
export function generateReference(rand?: () => number): string {
  const n = REFERENCE_ALPHABET.length;
  const pick = rand ? () => Math.min(Math.floor(rand() * n), n - 1) : () => randomInt(n);
  const chars = Array.from({ length: CODE_LENGTH }, () => REFERENCE_ALPHABET[pick()]);
  return REFERENCE_PREFIX + chars.join("");
}
