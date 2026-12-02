import { describe, expect, it } from "vitest";
import { activeChapterAt, chapterRestTime } from "../Journey/journeyTimeline";

describe("journey timeline maths", () => {
  it("hands over to the next chapter halfway through each crossfade", () => {
    expect(activeChapterAt(0, 4)).toBe(0);
    expect(activeChapterAt(0.64, 4)).toBe(0);
    expect(activeChapterAt(0.66, 4)).toBe(1);
    expect(activeChapterAt(2.2, 4)).toBe(2);
    expect(activeChapterAt(3.3, 4)).toBe(3);
  });

  it("rests each chapter inside its own hold", () => {
    for (const index of [0, 1, 2, 3]) {
      expect(activeChapterAt(chapterRestTime(index), 4)).toBe(index);
    }
  });
});
