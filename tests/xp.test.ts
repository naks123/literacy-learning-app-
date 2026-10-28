import { TIERS, completesTier, tierForLesson, xpAtLessonStart, xpForLesson } from "../src/lib/progression/xp";

describe("xp", () => {
  it("finishing each tier lands exactly on the next threshold", () => {
    for (const t of TIERS.slice(0, -1)) {
      const next = TIERS[t.level];
      expect(xpAtLessonStart(t.endingLesson) + xpForLesson(t.endingLesson)).toBe(next.requiredXP);
      expect(xpAtLessonStart(t.endingLesson + 1)).toBe(next.requiredXP);
    }
  });
  it("lesson 4 → 500 and Bunny; lesson 17 → 1500 and Puppy", () => {
    expect(xpAtLessonStart(5)).toBe(500);
    expect(tierForLesson(5).name).toBe("The Babbling Bunny");
    expect(xpAtLessonStart(18)).toBe(1500);
    expect(tierForLesson(18).name).toBe("The Phonics Puppy");
  });
  it("graduates at 25000", () => expect(xpAtLessonStart(129)).toBe(25000));
  it("detects tier ends", () => {
    expect(completesTier(4)).toBe(true);
    expect(completesTier(5)).toBe(false);
  });
});
