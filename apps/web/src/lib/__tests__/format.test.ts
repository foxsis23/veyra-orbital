import { describe, expect, it } from "vitest";
import { formatPrice } from "../format";

describe("formatPrice", () => {
  it("formats whole US dollars with grouping and no decimals", () => {
    expect(formatPrice(1_250_000)).toBe("$1,250,000");
    expect(formatPrice(4_800_000)).toBe("$4,800,000");
  });

  it("rounds rather than showing cents", () => {
    expect(formatPrice(2_400_000.6)).toBe("$2,400,001");
  });
});
