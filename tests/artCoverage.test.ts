import lessons from "../src/data/lessons.json";
import games from "../src/data/lessonGames.json";
import pictures from "../src/data/pictures.json";
import { coverageReport, requiredPictureWords } from "../src/art/coverage";
import { hasArt, WORD_ART } from "../src/art/words";
import type { LessonGame, UFLILesson } from "../src/types/curriculum";

describe("vocabulary art coverage", () => {
  const req = requiredPictureWords({ lessons: lessons as UFLILesson[], games: games as LessonGame[], pictures: pictures as Record<string, string> });

  it("every word pictured in lessons 1-20 has cut-paper art", () => {
    expect(req.length).toBeGreaterThan(20);
    expect(coverageReport(req, hasArt).missing).toEqual([]);
  });

  it("placement station 3 words have art", () => {
    for (const w of ["map", "man", "mop", "cap", "pan", "pin", "fin", "pig", "can", "fan", "cat", "hat", "bat", "rat"]) expect(hasArt(w)).toBe(true);
  });

  it("hasArt is case and punctuation tolerant", () => {
    expect(hasArt("Cat")).toBe(true);
    expect(hasArt("cat.")).toBe(true);
    expect(hasArt("zzz")).toBe(false);
    expect(Object.keys(WORD_ART).every((k) => k === k.toLowerCase())).toBe(true);
  });
});
