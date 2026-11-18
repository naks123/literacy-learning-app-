import { PLACEMENT_LINES, PLACEMENT_VARS, placementLine, type PlacementLineKind } from "../src/lib/copy/placement";

const KINDS = Object.keys(PLACEMENT_LINES) as PlacementLineKind[];
const BANNED = /\b(wrong|no|bad|fail|incorrect)\b/i;
/** Placement must never tell the child whether a tap was right. */
const VERDICT = /\b(right|correct|yes|great job|good job|you got it|nice|perfect answer|oops|try again|almost|close)\b/i;

describe("placement copy", () => {
  it.each(KINDS)("%s lines follow the copy rules", (kind) => {
    const pool = PLACEMENT_LINES[kind];
    expect(pool.length).toBeGreaterThanOrEqual(3);
    expect(new Set(pool).size).toBe(pool.length);
    for (const line of pool) {
      expect(line).not.toMatch(/[–—]/);
      expect(line).not.toMatch(BANNED);
      expect(line).not.toMatch(/\d/);
      expect(line).not.toMatch(/\b(xp|points?|score|level)\b/i);
      expect(line.length).toBeLessThan(90);
      for (const [, v] of line.matchAll(/\{(\w+)\}/g)) expect(PLACEMENT_VARS[kind]).toContain(v);
    }
  });

  it("the lines heard after a tap never signal right or wrong", () => {
    for (const kind of ["next", "soundPrompt", "blendIntro", "blendAsk", "wordPrompt"] as const)
      for (const line of PLACEMENT_LINES[kind]) expect(line).not.toMatch(VERDICT);
  });

  it("the blending lines never name the word (they take no {word})", () => {
    expect(PLACEMENT_VARS.blendIntro).toEqual([]);
    expect(PLACEMENT_VARS.blendAsk).toEqual([]);
    for (const line of [...PLACEMENT_LINES.blendIntro, ...PLACEMENT_LINES.blendAsk]) expect(line).not.toMatch(/\{/);
  });

  it("the after-tap line varies", () => expect(PLACEMENT_LINES.next.length).toBeGreaterThanOrEqual(4));

  it("the how-to line tells the child how to hear it again", () => {
    for (const line of PLACEMENT_LINES.howTo) expect(line).toMatch(/hear it again/i);
  });

  it.each(KINDS)("placementLine(%s) never repeats back to back and fills vars", (kind) => {
    let prev = "";
    for (let i = 0; i < 100; i++) {
      const l = placementLine(kind, { sound: "mmm", word: "map" });
      expect(l).not.toMatch(/[{}]/);
      expect(l).not.toBe(prev);
      prev = l;
    }
  });
});
