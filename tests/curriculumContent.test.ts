/* Curriculum correctness: content suitability, Hear It answer keys, taught-only options,
 * pictures, heart words and spoken phoneme strings. Reads the generated src/data/*.json. */
import * as fs from "node:fs";
import * as path from "node:path";
import lessonsJson from "../src/data/lessons.json";
import gamesJson from "../src/data/lessonGames.json";
import heartJson from "../src/data/heartWords.json";
import picturesJson from "../src/data/pictures.json";
import denyJson from "../data/overrides/denylist.json";
import soundsJson from "../data/overrides/lesson-sounds.json";
import synonymsJson from "../data/overrides/picture-synonyms.json";
import sentencesJson from "../data/overrides/sentences.json";
import kidWordsJson from "../data/overrides/kid-words.json";
import type { HeartWord, LessonGame, SoundRound, UFLILesson } from "../src/types/curriculum";
import { PHONEMES, PHONEME_INFO } from "../src/lib/curriculum/phonemes";
import {
  type LessonSoundOverride, SoundBook, checkCurriculum, deniedBase, emojiTooNew, lessonSounds, taughtOptions,
} from "../scripts/curriculum-rules";

const lessons = lessonsJson as UFLILesson[];
const games = gamesJson as LessonGame[];
const hearts = heartJson as HeartWord[];
const pictures = picturesJson as Record<string, string>;
const soundOv = soundsJson as unknown as Record<string, LessonSoundOverride>;
const sounds = new SoundBook(lessons.map((l) => lessonSounds(l, soundOv[String(l.lessonNumber)])));
const game = (n: number) => games[n - 1];
const rounds = (n: number) => game(n).game1Audio.soundRounds;
const options = (r: SoundRound) => [r.correct, ...r.distractors];
const spoken = (p: string) => PHONEME_INFO[p.replace(/\s*\([^)]*\)/g, "").trim()]?.sayAs;

describe("shared curriculum rules", () => {
  it("generated data passes every rule", () => {
    expect(checkCurriculum({
      lessons, games, heartWords: hearts, pictures, denylist: denyJson, sounds,
      synonyms: synonymsJson.pairs, heartCap: 2,
      sentenceAllow: Object.fromEntries(Object.entries(sentencesJson as Record<string, { allow?: string[] }>)
        .filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [Number(k), v.allow ?? []])),
      kidExclude: Object.keys(kidWordsJson.exclude),
    })).toEqual([]);
  });
});

describe("unsuitable content", () => {
  it("the denylist matcher catches word forms", () => {
    expect(deniedBase("slapped", denyJson)).toBe("slap");
    expect(deniedBase("Kidnap", denyJson)).toBe("kidnap");
    expect(deniedBase("fatter", denyJson)).toBe("fat");
    expect(deniedBase("flatter", denyJson)).toBeUndefined();
    expect(deniedBase("match", denyJson)).toBeUndefined();
  });

  const dataText = ["lessons.json", "lessonGames.json", "heartWords.json", "pictures.json"]
    .map((f) => fs.readFileSync(path.join(__dirname, "../src/data", f), "utf8")).join("\n");
  it.each(denyJson.words)("no generated kid data contains \"%s\"", (w) => {
    const hits = (dataText.match(/[A-Za-z]+/g) ?? []).filter((t) => deniedBase(t, denyJson) === w);
    expect(hits).toEqual([]);
  });
  it("no denied picture appears anywhere, including the firecracker and kitchen knife", () => {
    for (const e of denyJson.pictures) expect(dataText.includes(e)).toBe(false);
    expect(pictures.match).toBeUndefined();
    expect(pictures.knife).toBeUndefined();
  });
});

describe("Hear It answer keys", () => {
  it("L79 keys ar to /ar/ and or to /or/", () => {
    const byG = Object.fromEntries(rounds(79).map((r) => [r.correct, r]));
    expect(byG.ar.phoneme).toBe("/ar/");
    expect(byG.or.phoneme).toBe("/or/");
  });
  it("L118 keys ch to /sh/ and never offers sh against it", () => {
    const ch = rounds(118).find((r) => r.correct === "ch")!;
    expect(ch.phoneme).toBe("/sh/");
    expect(ch.distractors).not.toContain("sh");
    const gn = rounds(118).find((r) => r.correct === "gn");
    if (gn) expect(gn.phoneme).toBe("/n/");
  });
  it("L119 keys tion to /shən/ and sion to /zhən/", () => {
    // L119 is an affix lesson (no sound rounds since the 2.1 follow-up), so check its sound map
    const map = lessonSounds(lessons[118], soundOv["119"]);
    expect(map.tion[0]).toBe("/shən/");
    expect(map.sion[0]).toBe("/zhən/");
    expect(sounds.canSay("sion", "/shən/", 119)).toBe(true); // so sion is never a distractor for tion
    for (const r of rounds(119)) if (r.correct === "tion") expect(r.distractors).not.toContain("sion");
  });

  const SAME_SOUND: [string, string[]][] = [
    ["/k/", ["c", "k", "ck"]], ["/er/", ["ir", "er", "ur"]], ["/ā/", ["ai", "ay", "a_e"]],
    ["/ē/", ["ee", "ea", "ey"]], ["/ō/", ["oa", "ow", "oe", "o_e"]], ["/oi/", ["oi", "oy"]], ["/ī/", ["ie", "igh", "i_e"]],
  ];
  it.each([22, 44, 81, 84, 85, 86, 87, 95, 59, 110, 117, 111])("L%i offers no second spelling of the target sound", (n) => {
    for (const r of rounds(n)) {
      for (const [p, group] of SAME_SOUND) {
        if (r.phoneme !== p || !group.includes(r.correct)) continue;
        expect(r.distractors.filter((d) => group.includes(d) && !r.alsoCorrect.includes(d))).toEqual([]);
      }
    }
  });
  it("no round anywhere offers a distractor whose own sound is the target sound", () => {
    for (const g of games) for (const r of g.game1Audio.soundRounds) for (const d of r.distractors) {
      expect({ n: g.lessonNumber, d, says: sounds.canSay(d, r.phoneme, g.lessonNumber) }).toEqual({ n: g.lessonNumber, d, says: false });
    }
  });
  it("every round carries alsoCorrect", () => {
    for (const g of games) for (const r of g.game1Audio.soundRounds) expect(Array.isArray(r.alsoCorrect)).toBe(true);
  });
});

describe("only taught graphemes", () => {
  it.each([20, 21])("L%i sound options are all taught (no er, est or un)", (n) => {
    const taught = taughtOptions(lessons, n);
    for (const r of rounds(n)) for (const o of options(r)) expect(taught.has(o)).toBe(true);
    expect(rounds(n).flatMap(options).filter((o) => ["er", "est", "un"].includes(o))).toEqual([]);
  });
  it("L7's blend round includes f", () => {
    expect(game(7).game1Audio.blendRounds[0].target).toMatch(/f/);
  });
  it("L1 is the only lesson that previews an untaught letter", () => {
    for (const g of games.slice(1)) {
      const taught = taughtOptions(lessons, g.lessonNumber);
      for (const r of g.game1Audio.soundRounds) for (const o of options(r)) expect(`${g.lessonNumber}:${o}:${taught.has(o)}`).toBe(`${g.lessonNumber}:${o}:true`);
    }
  });
});

describe("pictures", () => {
  it.each(["moth", "cage", "napkin", "plum", "mop", "chip", "wig", "mud", "jump", "path", "bench", "tricycle", "wrist", "yak", "barn"])(
    "%s has no misleading picture", (w) => expect(pictures[w]).toBeUndefined());
  it("no two words share a picture unless they mean the same thing", () => {
    const seen = new Map<string, string>();
    for (const [w, e] of Object.entries(pictures)) {
      const other = seen.get(e);
      if (other) expect(synonymsJson.pairs.some((p) => p.includes(w) && p.includes(other))).toBe(true);
      seen.set(e, w);
    }
  });
  it("plurals never share their singular's picture", () => {
    for (const [w, e] of Object.entries(pictures)) for (const pl of [`${w}s`, `${w}es`]) if (pictures[pl]) expect(pictures[pl]).not.toBe(e);
  });
  it("no picture is newer than Emoji 13.0", () => {
    expect(Object.entries(pictures).filter(([, e]) => emojiTooNew(e))).toEqual([]);
    expect(emojiTooNew("🛝")).toBe(true);
    expect(emojiTooNew("🫙")).toBe(true);
    expect(emojiTooNew("🪵")).toBe(false);
  });
});

describe("heart words", () => {
  it.each(["so", "should", "here", "brother"])("%s is taught", (w) => {
    const h = hearts.find((x) => x.word === w)!;
    expect(h).toBeDefined();
    expect(hearts.filter((x) => x.lessonIntroduced === h.lessonIntroduced).length).toBeLessThanOrEqual(2);
    expect(lessons[h.lessonIntroduced - 1].heartWords).toContain(w);
  });
  it("no lesson introduces more than 2 heart words, and all 93 are scheduled", () => {
    expect(hearts.length).toBe(93);
    for (const l of lessons) expect(hearts.filter((h) => h.lessonIntroduced === l.lessonNumber).length).toBeLessThanOrEqual(2);
  });
  it("every heart word has a plain-words kid tip", () => {
    for (const h of hearts) {
      expect(h.kidTip).toMatch(new RegExp(`^In ${h.word},`));
      expect(h.kidTip).not.toMatch(/[/→–—]|->|\d/);
    }
  });
  it("teacher notes stay out of kid fields", () => {
    const and = hearts.find((h) => h.word === "and")!;
    expect(and.teacherNote).toMatch(/not yet taught/);
    for (const h of hearts) {
      expect(h.irregularPhoneme).not.toMatch(/\(|decodable|expected|not yet taught|\bL\d/);
      expect(`${h.kidTip} ${h.practiceSentence} ${h.visualCue} ${h.regularPhonemes}`).not.toMatch(/[–—]/);
    }
  });
  it("book-vowel heart words use /ŏŏ/", () => {
    for (const w of ["look", "book", "full", "pull", "push", "put", "could", "would", "should"]) {
      expect(hearts.find((h) => h.word === w)!.irregularPhoneme).toContain("/ŏŏ/");
    }
  });
});

describe("spoken phoneme strings", () => {
  it("no sayAs carries a keyword, a comma or notation", () => {
    for (const [id, info] of Object.entries(PHONEME_INFO)) {
      expect(`${id}: ${info.sayAs}`).not.toMatch(/: .*(as in|,|\/|[ŋəðæ]|\d|[–—])/);
      expect(info.sayAs.length).toBeGreaterThan(0);
    }
  });
  it("every lesson intro and Hear It phoneme has a spoken entry, never a letter-name fallback", () => {
    for (const l of lessons) if (l.targetGraphemes.length || l.soundOnly) expect(`${l.lessonNumber}:${!!spoken(l.phoneme)}`).toBe(`${l.lessonNumber}:true`);
    for (const g of games) for (const r of g.game1Audio.soundRounds) expect(PHONEME_INFO[r.phoneme]).toBeDefined();
  });
  it("fixes the audit's intro strings", () => {
    expect(spoken(lessons[41].phoneme)).not.toBe("f l s z");
    expect(spoken(lessons[50].phoneme)).toBe("ng");
    expect(spoken(lessons[106].phoneme)).toBe("ed and ing");
    expect(lessons[88].phoneme).toBe("/ŏŏ/");
    expect(lessons[89].phoneme).toBe("/oo/");
    expect(lessons[45].phoneme).not.toBe(lessons[46].phoneme);
    expect(spoken(lessons[45].phoneme)).not.toBe(spoken(lessons[46].phoneme));
  });
  it("/ū/ is retired", () => {
    expect(PHONEMES["/ū/"]).toBeUndefined();
    expect(JSON.stringify(lessons)).not.toContain("/ū/");
  });
});

describe("kid-facing strings", () => {
  it("have no em or en dash", () => {
    const kid: string[] = [];
    for (const l of lessons) kid.push(l.practiceSentence, ...l.decodableWords, ...l.exampleWords);
    for (const g of games) {
      const b = g.game3Bubbles;
      if (b.kind === "sentence") kid.push(b.sentence, ...b.tokens, ...b.distractorTokens);
      for (const r of g.game1Audio.blendRounds) kid.push(r.target, ...r.distractors);
    }
    for (const h of hearts) kid.push(h.kidTip, h.practiceSentence, h.word);
    for (const p of Object.values(PHONEME_INFO)) kid.push(p.sayAs, p.keyword, p.mouthCue);
    expect(kid.filter((s) => /[–—]/.test(s))).toEqual([]);
  });
});
