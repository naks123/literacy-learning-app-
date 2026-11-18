import { GAMES, HEART_WORDS, LESSONS, game, heartWordsFor, lesson } from "../src/lib/curriculum/data";
import { blendPhonemes, buildLessonPlan, canResume, heartCheckChoices, interactiveCount, isScored, kidWordsOf, knownPhonemes, MAX_ITEMS, pennantOf, phonemeId, readRoundsOf, resumePoint, resumeRun, reviewRound } from "../src/lib/progression/lessonPlan";
import { updateItem, type ItemId, type ItemStat } from "../src/lib/progression/review";

const empty = { completed: [] as number[], items: {}, sessions: 0 };

/** A profile that finished every lesson before n, with lots of items all overdue. */
function fullQueue(n: number) {
  const items: Partial<Record<ItemId, ItemStat>> = {};
  for (let l = 1; l < n; l++) {
    const g = game(l);
    for (const r of g.game1Audio.soundRounds) items[`g:${r.correct}`] = updateItem(undefined, false, 0, l);
    for (const r of g.game1Audio.blendRounds) items[`w:${r.target.toLowerCase()}`] = updateItem(undefined, false, 0, l);
    for (const h of heartWordsFor(l)) items[`h:${h.wordId}`] = updateItem(undefined, false, 0, l);
  }
  return { completed: Array.from({ length: n - 1 }, (_, i) => i + 1), items, sessions: 100 };
}

describe("lesson plan", () => {
  it.each(LESSONS.map((l) => l.lessonNumber))("L%i has at most 14 interactive items, empty and with a full review queue", (n) => {
    expect(interactiveCount(buildLessonPlan(n, empty))).toBeLessThanOrEqual(MAX_ITEMS);
    const full = buildLessonPlan(n, fullQueue(n));
    expect(interactiveCount(full)).toBeLessThanOrEqual(MAX_ITEMS);
    if (n > 3) expect(full.steps.some((s) => s.kind === "review")).toBe(true);
  });

  // These lessons had 3 heart words, and the old UI showed only 2. WS1's data may trim some lists.
  it.each([24, 32, 34, 58])("L%i includes all its heart words, or sends the trimmed ones to review", (n) => {
    const hearts = heartWordsFor(n);
    expect(hearts.length).toBeGreaterThanOrEqual(2);
    for (const prof of [empty, fullQueue(n)]) {
      const plan = buildLessonPlan(n, prof);
      const shown = plan.steps.filter((s) => s.kind === "heart").map((s) => s.itemId);
      for (const h of hearts) expect([...shown, ...plan.trimmedHearts]).toContain(`h:${h.wordId}`);
    }
  });

  it("every lesson includes all its heart words, or sends the trimmed ones to review", () => {
    expect(LESSONS.some((l) => heartWordsFor(l.lessonNumber).length >= 2)).toBe(true);
    for (const l of LESSONS) {
      const n = l.lessonNumber;
      const plan = buildLessonPlan(n, fullQueue(n));
      const shown = plan.steps.filter((s) => s.kind === "heart").map((s) => s.itemId);
      for (const h of heartWordsFor(n)) expect([...shown, ...plan.trimmedHearts]).toContain(`h:${h.wordId}`);
    }
  });

  it("starts with the intro, ends with done, and keeps the plan's order", () => {
    const kinds = buildLessonPlan(24, fullQueue(24)).steps.map((s) => s.kind);
    expect(kinds[0]).toBe("intro");
    expect(kinds[kinds.length - 1]).toBe("done");
    const order = ["intro", "review", "sound", "blend", "read", "trace", "build", "heart", "sentence", "pictureTap", "done"];
    const idx = kinds.map((k) => order.indexOf(k));
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  it("uses at most 3 review items, 2 sound, 2 blend, 2 build", () => {
    for (const l of LESSONS) {
      const kinds = buildLessonPlan(l.lessonNumber, fullQueue(l.lessonNumber)).steps.map((s) => s.kind);
      const c = (k: string) => kinds.filter((x) => x === k).length;
      expect(c("review")).toBeLessThanOrEqual(3);
      expect(c("sound")).toBeLessThanOrEqual(2);
      expect(c("blend")).toBeLessThanOrEqual(2);
      expect(c("build")).toBeLessThanOrEqual(2);
      expect(c("trace")).toBeLessThanOrEqual(1);
    }
  });

  it("only traces when the data has a trace letter", () => {
    for (const l of LESSONS) {
      const has = buildLessonPlan(l.lessonNumber, empty).steps.some((s) => s.kind === "trace");
      expect(has).toBe(game(l.lessonNumber).game2TraceBuild.traceLetters.length > 0);
    }
  });

  it("review and trace never decide mastery", () => {
    const plan = buildLessonPlan(24, fullQueue(24));
    for (const s of plan.steps) if (s.kind === "review" || s.kind === "trace") expect(isScored(s)).toBe(false);
    expect(plan.steps.filter(isScored).length).toBeGreaterThan(0);
  });

  it("the next try reshuffles and leads with the missed items", () => {
    const first = buildLessonPlan(24, empty);
    const missed = first.steps.filter((s) => s.kind === "build").map((s) => s.itemId!) as ItemId[];
    expect(missed.length).toBeGreaterThan(0);
    const again = buildLessonPlan(24, { ...empty, lessonAttempts: { 24: { tries: 1, missed } } });
    expect(again.attempt).toBe(2);
    expect(again.steps[1].itemId).toBe(missed[0]);
    expect(again.steps[1].seed).not.toBe(first.steps.find((s) => s.itemId === missed[0])!.seed);
  });

  it("rebuilds the same plan on resume", () => {
    const prof = fullQueue(30);
    const a = buildLessonPlan(30, prof);
    const later = { ...prof, sessions: 0 }; // review items no longer due after they were answered
    const b = buildLessonPlan(30, later, { attempt: a.attempt, reviewIds: a.reviewIds, lead: a.lead });
    expect(b.steps.map((s) => s.key)).toEqual(a.steps.map((s) => s.key));
  });

  // WS1's follow-up moves trace to new single-letter lessons only. Until its data is here (it is the
  // data that has readRounds), L45 still carries a trace letter, so this only runs once WS1 merges.
  const ws1Data = GAMES.some((g) => readRoundsOf(g).length > 0);
  (ws1Data ? it : it.skip)("no trace on L45 once WS1's follow-up has merged", () => {
    expect(buildLessonPlan(45, empty).steps.some((s) => s.kind === "trace")).toBe(false);
  });

  it("maps steps to the three pennants", () => {
    expect(pennantOf("sound")).toBe(0);
    expect(pennantOf("blend")).toBe(0);
    expect(pennantOf("build")).toBe(1);
    expect(pennantOf("heart")).toBe(1);
    expect(pennantOf("sentence")).toBe(2);
    expect(pennantOf("done")).toBe(3);
  });
});

describe("heart word checks", () => {
  it("every heart word gets 3 distinct choices including itself", () => {
    for (const h of HEART_WORDS) {
      const c = heartCheckChoices(h, h.lessonIntroduced, "t");
      expect(c).toContain(h.word);
      expect(c.length).toBe(3);
      expect(new Set(c.map((w) => w.toLowerCase())).size).toBe(3);
    }
  });
});

describe("review rounds", () => {
  it("a sound review never offers another spelling of the same sound", () => {
    const r = reviewRound("g:c", 30, 20, "s");
    expect(r?.kind).toBe("sound");
    if (r?.kind === "sound") {
      expect(r.round.distractors).not.toContain("k");
      expect(r.round.distractors.length).toBeGreaterThan(0);
    }
  });
  it("a word review is a blend with its sounds", () => {
    const r = reviewRound("w:sat", 10, 5, "s");
    expect(r?.kind).toBe("blend");
    if (r?.kind === "blend") expect(r.phonemes.length).toBe(3);
  });
});

describe("resume", () => {
  const prof = fullQueue(30);
  const plan = buildLessonPlan(30, prof);
  const mid = 4;
  const results = { [plan.steps[1].key]: true, [plan.steps[2].key]: false };

  it("asks only for the same lesson, and only past the intro", () => {
    expect(canResume(30, { ...prof, resume: resumePoint(plan, mid, results) })).toBe(true);
    expect(canResume(31, { ...prof, resume: resumePoint(plan, mid, results) })).toBe(false);
    expect(canResume(30, { ...prof, resume: resumePoint(plan, 0, {}) })).toBe(false);
    expect(canResume(30, { ...prof, resume: null })).toBe(false);
    expect(resumeRun(30, { ...prof, resume: null })).toBeNull();
  });

  it("picks the exact run back up after answers changed the review queue", () => {
    // Answering moved the review items up a box, so they are no longer due. The plan must not shift.
    const later = { ...prof, sessions: 0, resume: resumePoint(plan, mid, results) };
    const run = resumeRun(30, later)!;
    expect(run.plan.steps.map((s) => s.key)).toEqual(plan.steps.map((s) => s.key));
    expect(run.plan.attempt).toBe(plan.attempt);
    expect(run.idx).toBe(mid);
    expect(run.results).toEqual(results);
  });

  it("keeps a repeat's attempt and lead", () => {
    const missed = plan.steps.filter((s) => s.kind === "build").map((s) => s.itemId!) as ItemId[];
    const again = buildLessonPlan(30, { ...prof, lessonAttempts: { 30: { tries: 1, missed } } });
    const run = resumeRun(30, { ...prof, resume: resumePoint(again, 2, {}) })!;
    expect(run.plan.attempt).toBe(2);
    expect(run.plan.steps.map((s) => s.key)).toEqual(again.steps.map((s) => s.key));
  });

  it("drops stale answers and never lands on done", () => {
    const stale = { ...resumePoint(plan, plan.steps.length - 1, { ...results, "gone:0": true }) };
    const run = resumeRun(30, { ...prof, resume: stale })!;
    expect(run.plan.steps[run.idx].kind).not.toBe("done");
    expect(run.results["gone:0"]).toBeUndefined();
  });
});

describe("word sounds from the data", () => {
  it("prefers a round's own phonemes", () => {
    expect(blendPhonemes("sat", 10, ["/s/", "/ă/", "/t/"])).toEqual(["/s/", "/ă/", "/t/"]);
  });

  it("uses WS1's blend phonemes, else Read It or Build It tile sounds, for any word the data spells out", () => {
    for (const g of GAMES) {
      for (const r of g.game1Audio.blendRounds as { target: string; phonemes?: string[] }[]) {
        if (r.phonemes?.length && r.phonemes.every((p) => phonemeId(p))) expect(knownPhonemes(r.target)).toEqual(r.phonemes.map((p) => phonemeId(p)));
      }
    }
    const b = GAMES.flatMap((g) => g.game2TraceBuild.buildWords).find((w) => w.tiles.every((t) => phonemeId(t.p)))!;
    expect(knownPhonemes(b.word)).toBeDefined();
    expect(knownPhonemes(b.word)!.length).toBeGreaterThan(0);
  });

  it("a word review plays the data's sounds when it has them", () => {
    const b = GAMES.filter((g) => g.lessonNumber < 20).flatMap((g) => g.game2TraceBuild.buildWords).find((w) => knownPhonemes(w.word))!;
    const r = reviewRound(`w:${b.word.toLowerCase()}`, 20, 19, "s");
    if (r?.kind === "blend") expect(r.phonemes).toEqual(knownPhonemes(b.word));
  });
});

describe("kid-facing word lists", () => {
  it("read kidWords when the data has them, else the decodable words", () => {
    const l = lesson(10);
    expect(kidWordsOf(l)).toEqual((l as { kidWords?: string[] }).kidWords ?? l.decodableWords);
    expect(kidWordsOf({ ...l, kidWords: ["sat"] } as typeof l)).toEqual(["sat"]);
  });
});
