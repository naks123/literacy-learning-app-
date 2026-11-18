/* Curriculum pedagogy (plan 2.1 follow-up): trace only for new letters, no sound rounds in
 * review and rule lessons, Read It rounds, intros, kid word lists, decodable sentences and
 * spot checks on the phonemes each tile says. Reads the generated src/data/*.json. */
import lessonsJson from "../src/data/lessons.json";
import gamesJson from "../src/data/lessonGames.json";
import heartJson from "../src/data/heartWords.json";
import picturesJson from "../src/data/pictures.json";
import denyJson from "../data/overrides/denylist.json";
import kidWordsJson from "../data/overrides/kid-words.json";
import sentencesJson from "../data/overrides/sentences.json";
import type { HeartWord, LessonGame, UFLILesson } from "../src/types/curriculum";
import { PHONEMES } from "../src/lib/curriculum/phonemes";
import {
  decodable, decodeContext, deniedBase, emojiTooNew, knownNames, undecodableWords,
} from "../scripts/curriculum-rules";

const lessons = lessonsJson as UFLILesson[];
const games = gamesJson as LessonGame[];
const hearts = heartJson as HeartWord[];
const pictures = picturesJson as Record<string, string>;
const game = (n: number) => games[n - 1];
const lesson = (n: number) => lessons[n - 1];
const allBlends = games.flatMap((g) => g.game1Audio.blendRounds.map((b) => ({ n: g.lessonNumber, b })));
const allReads = games.flatMap((g) => (g.game1Audio.readRounds ?? []).map((r) => ({ n: g.lessonNumber, r })));
const sentenceAllow = sentencesJson as Record<string, { allow?: string[]; reason?: string }>;

describe("trace only in lessons that introduce a new letter", () => {
  it("L45 (sh) has no trace step", () => {
    expect(game(45).game2TraceBuild.traceLetters).toEqual([]);
  });

  it("every traced letter is a single a to z letter, traced once across the curriculum", () => {
    const seen = new Set<string>();
    for (const g of games) {
      for (const t of g.game2TraceBuild.traceLetters) {
        expect(t).toMatch(/^[a-z]$/);
        expect(seen.has(t)).toBe(false);
        seen.add(t);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(20);
  });

  it("only grapheme lessons trace", () => {
    for (const g of games) {
      if (g.game2TraceBuild.traceLetters.length) expect(lesson(g.lessonNumber).conceptKind).toBe("grapheme");
    }
  });
});

describe("Hear It in review, rule, syllable and affix lessons", () => {
  it("L110 has 0 sound rounds and at least 1 blend round", () => {
    expect(game(110).game1Audio.soundRounds).toHaveLength(0);
    expect(game(110).game1Audio.blendRounds.length).toBeGreaterThanOrEqual(1);
  });

  it("no non-grapheme lesson has sound rounds, and every lesson has at least 1 Hear It round", () => {
    for (const g of games) {
      const a = g.game1Audio;
      if (lesson(g.lessonNumber).conceptKind !== "grapheme") expect(a.soundRounds).toHaveLength(0);
      expect(a.soundRounds.length + a.blendRounds.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("Read It rounds", () => {
  it("exist for most lessons", () => {
    expect(games.filter((g) => (g.game1Audio.readRounds ?? []).length > 0).length).toBeGreaterThan(110);
  });

  it("every picture-mode ReadRound has 3 distinct pictured choices", () => {
    const pics = allReads.filter(({ r }) => r.mode === "picture");
    expect(pics.length).toBeGreaterThan(0);
    for (const { r } of pics) {
      expect(r.choices).toHaveLength(3);
      expect(new Set(r.choices).size).toBe(3);
      expect(r.choices).toContain(r.word);
      const shown = r.choices.map((c) => pictures[c]);
      expect(shown.every(Boolean)).toBe(true);
      expect(new Set(shown).size).toBe(3);
    }
  });

  it("every listen-mode ReadRound is the word plus one different foil", () => {
    for (const { r } of allReads.filter(({ r }) => r.mode === "listen")) {
      expect(r.choices).toHaveLength(2);
      expect(r.choices).toContain(r.word);
      expect(r.choices[0]).not.toBe(r.choices[1]);
    }
  });

  it("tiles spell the word and every choice is a kid word taught by then", () => {
    for (const { n, r } of allReads) {
      expect(r.tiles.map((t) => t.g).join("")).toBe(r.word);
      const kid = new Set(lessons.slice(0, n).flatMap((l) => l.kidWords ?? []));
      for (const c of r.choices) expect(kid.has(c)).toBe(true);
    }
  });
});

describe("blend rounds", () => {
  it("phonemes, when given, are canonical ids", () => {
    const ids = new Set(Object.keys(PHONEMES));
    for (const { b } of allBlends) for (const p of b.phonemes ?? []) expect(ids.has(p)).toBe(true);
  });

  it("pictured is true exactly when every option has its own distinct picture", () => {
    for (const { b } of allBlends) {
      const opts = [b.target, ...b.distractors];
      const all = opts.every((w) => pictures[w]) && new Set(opts.map((w) => pictures[w])).size === opts.length;
      expect(b.pictured).toBe(all);
    }
    expect(allBlends.some(({ b }) => b.pictured)).toBe(true);
  });
});

describe("tile sounds (spot checks)", () => {
  const ph = (w: string) => {
    const hit = [...allBlends.map(({ b }) => (b.target === w ? b.phonemes : undefined)),
      ...allReads.map(({ r }) => (r.word === w ? r.tiles.filter((t) => t.p).map((t) => t.p) : undefined))]
      .find(Boolean);
    if (!hit) throw new Error(`${w} is not in any blend or read round`);
    return hit;
  };
  it.each([
    ["dogs", "/z/", -1], ["cats", "/s/", -1], ["jumped", "/t/", -1], ["cent", "/s/", 0],
    ["landed", "/d/", -1],
  ] as const)("%s has %s at %i", (w, p, at) => {
    expect(ph(w).at(at)).toBe(p);
  });
  it.each([["crowd", "/ow/"], ["crook", "/ŏŏ/"], ["ball", "/aw/"], ["snow", "/ō/"], ["happy", "/ē/"], ["cry", "/ī/"]])(
    "%s says %s", (w, p) => { expect(ph(w)).toContain(p); });
  it("this starts voiced and thin starts unvoiced", () => {
    expect(ph("this")[0]).toBe("/TH/");
    expect(ph("thin")[0]).toBe("/th/");
  });
});

describe("intros", () => {
  const ids = new Set(Object.keys(PHONEMES));
  it("every lesson has an intro with a kid line, a printable show and canonical ids", () => {
    for (const l of lessons) {
      const i = l.intro;
      expect(i).toBeDefined();
      if (!i) continue;
      expect(i.kidLine.length).toBeGreaterThan(0);
      expect(i.kidLine).not.toMatch(/[—–/‿_\d]/);
      expect(i.kidLine).not.toMatch(/\b(wrong|no|bad|fail|incorrect)\b/i);
      expect(i.show).not.toContain("_");
      for (const p of i.phonemeIds) expect(ids.has(p)).toBe(true);
      if (i.keyword) expect(i.keyword).not.toMatch(/as in|,/);
    }
  });

  it("new-sound intros speak at least one sound", () => {
    for (const l of lessons) if (l.intro?.kind === "newSound") expect(l.intro.phonemeIds.length).toBeGreaterThan(0);
  });

  it("the VCe intro shows a tie and the book vowel is /ŏŏ/", () => {
    expect(lesson(54).intro?.show).toBe("a‿e");
    expect(lesson(89).intro?.phonemeIds).toEqual(["/ŏŏ/"]);
  });
});

describe("kid word lists", () => {
  const excluded = new Set(Object.keys(kidWordsJson.exclude));
  it("leave out denied and excluded words", () => {
    for (const l of lessons) {
      for (const w of l.kidWords ?? []) {
        expect(deniedBase(w.toLowerCase(), denyJson)).toBeUndefined();
        expect(excluded.has(w.toLowerCase())).toBe(false);
      }
    }
  });

  it("are a subset of the lesson's decodable words, with names kept capitalized", () => {
    for (const l of lessons) {
      const dec = new Set(l.decodableWords);
      for (const w of l.kidWords ?? []) expect(dec.has(w)).toBe(true);
    }
  });

  it("every exclusion has a reason", () => {
    for (const r of Object.values(kidWordsJson.exclude)) expect(String(r).length).toBeGreaterThan(3);
  });
});

describe("decodable practice sentences", () => {
  const names = knownNames(lessons);
  it("every sentence is decodable apart from listed exceptions", () => {
    for (const l of lessons) {
      if (!l.practiceSentence) continue;
      const c = decodeContext(lessons, hearts, l.lessonNumber);
      const allow = new Set((sentenceAllow[String(l.lessonNumber)]?.allow ?? []).map((w) => w.toLowerCase()));
      const bad = undecodableWords(l.practiceSentence, c, names).filter((w) => !allow.has(w.toLowerCase()));
      expect({ n: l.lessonNumber, bad }).toEqual({ n: l.lessonNumber, bad: [] });
    }
  });

  it("every exception has a reason", () => {
    for (const [k, v] of Object.entries(sentenceAllow)) if (/^\d+$/.test(k) && v.allow?.length) expect(v.reason).toBeTruthy();
  });

  it("decodable() respects what has been taught", () => {
    expect(decodable("ship", decodeContext(lessons, hearts, 10))).toBe(false);
    expect(decodable("ship", decodeContext(lessons, hearts, 45))).toBe(true);
    expect(decodable("cake", decodeContext(lessons, hearts, 53))).toBe(false);
    expect(decodable("cake", decodeContext(lessons, hearts, 54))).toBe(true);
    expect(decodable("jumped", decodeContext(lessons, hearts, 64))).toBe(true);
  });
});

describe("emoji rule", () => {
  it("bans emoji newer than 13.0 (slide, jar) and keeps older ones", () => {
    expect(emojiTooNew("🛝")).toBe(true);
    expect(emojiTooNew("🫙")).toBe(true);
    expect(emojiTooNew("🪁")).toBe(false);
    expect(emojiTooNew("🐱")).toBe(false);
  });

  it("holds for every picture", () => {
    for (const e of Object.values(pictures)) expect(emojiTooNew(e)).toBe(false);
  });
});
