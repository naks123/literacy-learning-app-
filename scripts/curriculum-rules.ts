/* Pure curriculum rules shared by scripts/build-curriculum.ts, scripts/validate-data.ts and tests.
 * No file system access here, so jest can import it directly. */
import type { HeartWord, LessonGame, UFLILesson } from "../src/types/curriculum";
import { DEFAULT_PHONEMES, LONG_VOWEL, PHONEMES, PHONEME_INFO, SOUND_ALIKE } from "../src/lib/curriculum/phonemes";
import { MULTI_GRAPHEMES, VCE, segment } from "../src/lib/curriculum/segment";

// ---------- denylist ----------
export interface Denylist { words: string[]; pictures: string[] }

/** The denied base word a token matches, if any ("slapped" → "slap"). */
export function deniedBase(token: string, list: Denylist): string | undefined {
  const t = token.toLowerCase().replace(/[^a-z]/g, "");
  if (!t) return undefined;
  return list.words.find((w) => {
    if (t === w) return true;
    if (!t.startsWith(w)) return false;
    const rest = t.slice(w.length);
    return new RegExp(`^${w[w.length - 1]}?(s|es|ed|d|ing|er|est|y|ly|ies)$`).test(rest);
  });
}
/** Every denied word in a piece of text. */
export function deniedIn(text: string, list: Denylist): string[] {
  return (text.match(/[A-Za-z']+/g) ?? []).map((t) => deniedBase(t, list)).filter((x): x is string => !!x);
}

// ---------- graphemes and sounds ----------
/** "-ing" → "ing", "un-" → "un", "_ce" → "ce"; "a_e" stays. */
export const normG = (g: string) => g.replace(/^-|-$/g, "").replace(/^_/, "");
export const isAffix = (g: string) => /^-|-$/.test(g);

/** Phoneme ids in a lesson phoneme string, ignoring parenthesized notes. */
export const phonemeTokens = (p: string): string[] => p.replace(/\s*\([^)]*\)/g, "").match(/\/[^/]+\//g) ?? [];

/** The sound an option makes with no lesson context. */
export function defaultSound(g: string): string {
  if (VCE.includes(g)) return LONG_VOWEL[g[0]];
  return DEFAULT_PHONEMES[g] ?? `/${g}/`;
}

export type SoundMap = Record<string, string[]>;
export interface LessonSoundOverride { phoneme?: string; sounds?: SoundMap }

/** Every sound each focus grapheme (normalized) makes in this lesson, main sound first. */
export function lessonSounds(l: UFLILesson, ov?: LessonSoundOverride): SoundMap {
  const focus = l.targetGraphemes.map(normG);
  const toks = phonemeTokens(l.phoneme);
  const out: SoundMap = {};
  focus.forEach((g, i) => {
    const def = DEFAULT_PHONEMES[g] ?? (VCE.includes(g) ? LONG_VOWEL[g[0]] : undefined);
    if (ov?.sounds?.[g]) out[g] = ov.sounds[g];
    else if (def && toks.includes(def)) out[g] = [def];
    else if (toks.length === focus.length) out[g] = [toks[i]];
    else out[g] = [toks[0] ?? defaultSound(g)];
  });
  for (const [g, ps] of Object.entries(ov?.sounds ?? {})) out[g] ??= ps;
  return out;
}

/** Sounds known for each option by lesson n (the default sound is always known). */
export class SoundBook {
  private byLesson: SoundMap[] = [];
  constructor(maps: SoundMap[]) { this.byLesson = maps; }
  soundsOf(g: string, n: number): Set<string> {
    const s = new Set([defaultSound(g)]);
    for (let i = 0; i < n && i < this.byLesson.length; i++) for (const p of this.byLesson[i][g] ?? []) s.add(p);
    return s;
  }
  /** Could a child who knows lesson n's sounds hear option g as `phoneme`? */
  canSay(g: string, phoneme: string, n: number): boolean {
    for (const s of this.soundsOf(g, n)) if (alike(s, phoneme)) return true;
    return false;
  }
}
export function alike(a: string, b: string): boolean {
  return a === b || SOUND_ALIKE.some((grp) => grp.includes(a) && grp.includes(b));
}

/** Does a word contain one of the lesson's focus graphemes? */
export function hasFocus(word: string, l: UFLILesson, taught: Set<string>): boolean {
  const w = word.toLowerCase();
  if (!l.targetGraphemes.length) return true;
  return l.targetGraphemes.some((t) => {
    if (/^-/.test(t)) return w.endsWith(normG(t));
    if (/-$/.test(t)) return w.startsWith(normG(t));
    if (VCE.includes(t)) return new RegExp(`${t[0]}[^aeiou]e`).test(w);
    if (t.startsWith("_")) return w.includes(normG(t));
    return segment(w, { taught }).some((x) => x.g.toLowerCase() === t);
  });
}

// ---------- checks (data:validate and tests) ----------
export interface CheckInput {
  lessons: UFLILesson[]; games: LessonGame[]; heartWords: HeartWord[]; pictures: Record<string, string>;
  denylist: Denylist; sounds: SoundBook; synonyms: string[][]; heartCap: number; sheetHeartWords?: string[];
  /** lesson → words its practice sentence may use although not yet decodable (data/overrides/sentences.json) */
  sentenceAllow?: Record<number, string[]>;
  /** words kept out of kidWords (data/overrides/kid-words.json) */
  kidExclude?: string[];
}

export const KID_TEXT_BANNED = /\b(wrong|no|bad|fail|incorrect)\b/i;
/** Lesson 1 teaches one letter, so its only possible distractor previews lesson 2's m. */
export const PREVIEW_DISTRACTORS: Record<number, string[]> = { 1: ["m"] };

/** Emoji 13.0 or older only. U+1FA70..U+1FAFF holds Emoji 12 to 15; only these are verified 12/13. */
const SYMBOLS_EXT_A_OK = new Set([0x1fa81, 0x1fa91, 0x1fa99, 0x1fa9a, 0x1faa2, 0x1faa8, 0x1fab5]);
const NEWER_THAN_13 = (cp: number) =>
  (cp >= 0x1fa70 && cp <= 0x1faff && !SYMBOLS_EXT_A_OK.has(cp)) ||
  (cp >= 0x1f6dc && cp <= 0x1f6df) || cp === 0x1f7f0 || cp === 0x1f979 || cp === 0x1f9cc;
export function emojiTooNew(e: string): boolean {
  return [...e].some((ch) => NEWER_THAN_13(ch.codePointAt(0) ?? 0));
}

/** Taught options (normalized) by lesson n: letters, multi-letter graphemes, split digraphs and affixes. */
export function taughtOptions(lessons: UFLILesson[], n: number): Set<string> {
  const s = new Set<string>();
  for (const l of lessons) {
    if (l.lessonNumber > n) break;
    for (const t of l.targetGraphemes) {
      s.add(normG(t));
      if (t === "-all") s.add("ll");
    }
  }
  return s;
}
/** Graphemes a word may be split into by lesson n (what segment() is allowed to use). */
export function taughtGraphemes(lessons: UFLILesson[], n: number): Set<string> {
  const s = new Set<string>();
  for (const l of lessons) {
    if (l.lessonNumber > n) break;
    for (const t of l.targetGraphemes) {
      s.add(t);
      if (t === "-all") s.add("ll");
      if (isAffix(t) && MULTI_GRAPHEMES.includes(normG(t))) s.add(normG(t));
    }
    if (l.lessonNumber >= 42) ["ff", "ll", "ss", "zz"].forEach((g) => s.add(g));
  }
  return s;
}

const kidText = (s: string) => {
  const e: string[] = [];
  if (/[–—]/.test(s)) e.push("has an em or en dash");
  return e;
};
/** A line Pip says or shows: copy rules plus nothing that reads badly aloud. */
const kidLineProblems = (s: string) => [
  ...kidText(s),
  ...(KID_TEXT_BANNED.test(s) ? ["breaks the copy rules"] : []),
  ...(/\d/.test(s) ? ["has a digit"] : []),
  ...(/[/_‿]/.test(s) ? ["has a slash, underscore or tie"] : []),
];

export function checkCurriculum(d: CheckInput): string[] {
  const errors: string[] = [];
  const fail = (m: string) => errors.push(m);
  const denied = (where: string, text: string) => { for (const w of deniedIn(text, d.denylist)) fail(`${where}: denied word "${w}" in "${text}"`); };

  // pictures
  const byEmoji = new Map<string, string[]>();
  for (const [w, e] of Object.entries(d.pictures)) {
    if (d.denylist.pictures.includes(e)) fail(`picture for "${w}" is denied (${e})`);
    if (deniedBase(w, d.denylist)) fail(`picture word "${w}" is denied`);
    if (emojiTooNew(e)) fail(`picture for "${w}" is newer than Emoji 13.0 (${e})`);
    byEmoji.set(e, [...(byEmoji.get(e) ?? []), w]);
  }
  const syn = (a: string, b: string) => d.synonyms.some((p) => p.includes(a) && p.includes(b));
  for (const [e, ws] of byEmoji) for (let i = 1; i < ws.length; i++) if (!syn(ws[0], ws[i])) fail(`"${ws[0]}" and "${ws[i]}" share the picture ${e}`);

  // lessons
  for (const l of d.lessons) {
    const n = l.lessonNumber;
    for (const w of [...l.decodableWords, ...l.exampleWords]) denied(`L${n} word`, w);
    denied(`L${n} sentence`, l.practiceSentence);
    for (const p of kidText(l.practiceSentence)) fail(`L${n} sentence ${p}`);
    if (l.targetGraphemes.length || l.soundOnly) {
      const info = PHONEME_INFO[l.phoneme.replace(/\s*\([^)]*\)/g, "").trim()];
      if (!info) fail(`L${n} intro phoneme "${l.phoneme}" has no spoken entry`);
    }
  }

  // sentences: decodable from taught graphemes, heart words so far and capitalized names
  const names = knownNames(d.lessons);
  for (const l of d.lessons) {
    const c = decodeContext(d.lessons, d.heartWords, l.lessonNumber);
    const allow = d.sentenceAllow?.[l.lessonNumber] ?? [];
    for (const w of undecodableWords(l.practiceSentence, c, names)) if (!allow.includes(w)) fail(`L${l.lessonNumber} sentence word "${w}" is not decodable yet (add an exception with a reason to sentences.json)`);
  }

  // intros and kid word lists
  for (const l of d.lessons) {
    const n = l.lessonNumber;
    for (const w of l.kidWords ?? []) { denied(`L${n} kidWords`, w); if (d.kidExclude?.includes(w.toLowerCase())) fail(`L${n} kidWords has excluded "${w}"`); }
    for (const id of l.phonemeIds ?? []) if (!PHONEMES[id]) fail(`L${n} phonemeIds has non-canonical ${id}`);
    const i = l.intro;
    if (!i) { fail(`L${n} has no intro`); continue; }
    if (/_/.test(i.show)) fail(`L${n} intro show has "_": ${i.show}`);
    for (const id of i.phonemeIds) if (!PHONEMES[id]) fail(`L${n} intro has non-canonical ${id}`);
    if (i.kind === "newSound" && !i.phonemeIds.length) fail(`L${n} newSound intro has no sounds`);
    if (!i.kidLine) fail(`L${n} intro has no kid line`);
    for (const p of kidLineProblems(i.kidLine)) fail(`L${n} intro kid line ${p}: ${i.kidLine}`);
    if (i.keyword) { denied(`L${n} keyword`, i.keyword); for (const p of kidLineProblems(i.keyword)) fail(`L${n} keyword ${p}`); }
  }

  // trace only where a new single letter is introduced
  const seenLetters = new Set<string>();
  for (const g of d.games) {
    const l = d.lessons[g.lessonNumber - 1];
    const fresh = l.targetGraphemes.map((x) => (x === "qu" ? "q" : x)).filter((x) => /^[a-z]$/.test(x) && !seenLetters.has(x));
    for (const t of g.game2TraceBuild.traceLetters) if (!fresh.includes(t)) fail(`L${g.lessonNumber} traces "${t}" but does not introduce it`);
    fresh.forEach((x) => seenLetters.add(x));
  }

  // games
  for (const g of d.games) {
    const n = g.lessonNumber;
    const l = d.lessons[n - 1];
    const a = g.game1Audio;
    if (l.conceptKind !== "grapheme" && a.soundRounds.length) fail(`L${n} (${l.conceptKind}) has sound rounds`);
    if (a.soundRounds.length + a.blendRounds.length < 1) fail(`L${n} has no Hear It round`);
    const kidSoFar = new Set(d.lessons.filter((x) => x.lessonNumber <= n).flatMap((x) => (x.kidWords ?? x.decodableWords).map((w) => w.toLowerCase())));
    for (const r of a.blendRounds) {
      for (const id of r.phonemes ?? []) if (!PHONEMES[id]) fail(`L${n} blend ${r.target} phoneme ${id} is not canonical`);
      const all = [r.target.toLowerCase(), ...r.distractors];
      if (r.pictured && !all.every((w) => d.pictures[w])) fail(`L${n} blend ${r.target} marked pictured without pictures`);
    }
    for (const r of a.readRounds ?? []) {
      if (r.tiles.map((t) => t.g).join("") !== r.word) fail(`L${n} read tiles do not spell ${r.word}`);
      if (!r.choices.includes(r.word)) fail(`L${n} read choices miss ${r.word}`);
      if (new Set(r.choices).size !== r.choices.length) fail(`L${n} read choices repeat`);
      for (const w of r.choices) { denied(`L${n} read`, w); if (!kidSoFar.has(w)) fail(`L${n} read choice "${w}" is not a taught kid word`); }
      if (r.mode === "picture") {
        if (r.choices.length !== 3) fail(`L${n} picture read round needs 3 choices`);
        const pics = r.choices.map((w) => d.pictures[w]);
        if (pics.some((p) => !p) || new Set(pics).size !== 3) fail(`L${n} picture read round needs 3 distinct pictures`);
      } else if (r.choices.length !== 2) fail(`L${n} listen read round needs 2 choices`);
      if (!hasFocus(r.word, l, taughtGraphemes(d.lessons, n))) fail(`L${n} read word ${r.word} lacks the focus grapheme`);
    }
    const opts = taughtOptions(d.lessons, n);
    const taught = taughtGraphemes(d.lessons, n);
    const letterOk = (x: string) => opts.has(x) || (x.length === 1 && opts.has(x));
    for (const r of g.game1Audio.soundRounds) {
      if (!PHONEME_INFO[r.phoneme]) fail(`L${n} sound round phoneme ${r.phoneme} has no spoken entry`);
      if (!d.sounds.canSay(r.correct, r.phoneme, n)) fail(`L${n} key: "${r.correct}" is not known to say ${r.phoneme}`);
      for (const x of r.distractors) {
        if (!opts.has(x) && !(PREVIEW_DISTRACTORS[n] ?? []).includes(x)) fail(`L${n} sound distractor "${x}" not taught yet`);
        if (d.sounds.canSay(x, r.phoneme, n) && !r.alsoCorrect.includes(x)) fail(`L${n} distractor "${x}" also says ${r.phoneme}`);
      }
      if (!opts.has(r.correct)) fail(`L${n} sound answer "${r.correct}" not taught yet`);
    }
    for (const r of g.game1Audio.blendRounds) {
      for (const w of [r.target, ...r.distractors]) {
        denied(`L${n} blend`, w);
        for (const t of segment(w, { taught })) if (!letterOk(t.g.toLowerCase())) fail(`L${n} blend word "${w}" uses untaught "${t.g}"`);
      }
      if (!hasFocus(r.target, l, taught) && l.decodableWords.some((w) => hasFocus(w, l, taught) && !/^[A-Z]/.test(w))) fail(`L${n} blend target "${r.target}" lacks the focus grapheme`);
    }
    for (const b of g.game2TraceBuild.buildWords) {
      denied(`L${n} build`, b.word);
      for (const x of b.tilePool) if (!letterOk(x)) fail(`L${n} build tile "${x}" not taught yet`);
      for (const t of b.tiles) if (t.p && !PHONEME_INFO[t.p]) fail(`L${n} tile ${t.g} phoneme ${t.p} has no spoken entry`);
    }
    const b3 = g.game3Bubbles;
    if (b3.kind === "sentence") { denied(`L${n} bubbles`, b3.sentence); b3.distractorTokens.forEach((t) => denied(`L${n} bubbles`, t)); }
    else [...b3.matches, ...b3.nonMatches].forEach((t) => denied(`L${n} picture tap`, t));
  }

  // heart words
  const perLesson = new Map<number, number>();
  for (const h of d.heartWords) {
    perLesson.set(h.lessonIntroduced, (perLesson.get(h.lessonIntroduced) ?? 0) + 1);
    if (!h.kidTip) fail(`${h.word}: no kid tip`);
    if (/[/→]|->/.test(h.kidTip)) fail(`${h.word}: kid tip has notation: ${h.kidTip}`);
    // the heart word itself may be "no"; everything else follows Pip's copy rules
    if (KID_TEXT_BANNED.test(h.kidTip.replace(new RegExp(`\\b${h.word}\\b`, "gi"), ""))) fail(`${h.word}: kid tip breaks the copy rules: ${h.kidTip}`);
    for (const p of kidText(h.kidTip)) fail(`${h.word} kid tip ${p}`);
    if (/\(|\bL\d|decodable|expected|not yet taught|syllable/i.test(h.irregularPhoneme)) fail(`${h.word}: teacher note in irregularPhoneme: ${h.irregularPhoneme}`);
    for (const p of h.irregularPhoneme.match(/\/[^/]+\//g) ?? []) if (!PHONEME_INFO[p]) fail(`${h.word}: ${p} has no spoken entry`);
    for (const f of [h.practiceSentence, h.visualCue, h.regularPhonemes]) for (const p of kidText(f)) fail(`${h.word} ${p}`);
    denied(`${h.word} sentence`, h.practiceSentence);
  }
  for (const [n, c] of perLesson) if (c > d.heartCap) fail(`L${n} introduces ${c} heart words (cap ${d.heartCap})`);
  for (const w of d.sheetHeartWords ?? []) if (!d.heartWords.some((h) => h.word.toLowerCase() === w.toLowerCase())) fail(`heart word "${w}" is never taught`);
  for (const l of d.lessons) {
    const want = d.heartWords.filter((h) => h.lessonIntroduced === l.lessonNumber).map((h) => h.word);
    if (want.join() !== l.heartWords.join()) fail(`L${l.lessonNumber} heartWords ${l.heartWords} != registry ${want}`);
  }
  return errors;
}

// ---------- decodability (practice sentences) ----------
const DOUBLES = new Set(["ff", "ll", "ss", "zz"]);
const SUFFIXES = ["ness", "ment", "less", "able", "ible", "ful", "ing", "est", "ish", "ed", "er", "es", "ly", "s", "y"];
const PREFIXES = ["dis", "pre", "uni", "tri", "un", "re", "bi"];

export interface DecodeContext { opts: Set<string>; hearts: Set<string>; listed: Set<string> }
/** Context for lesson n: taught options, heart words introduced so far, words the sheet lists as decodable so far. */
export function decodeContext(lessons: UFLILesson[], heartWords: HeartWord[], n: number): DecodeContext {
  return {
    opts: taughtOptions(lessons, n),
    hearts: new Set(heartWords.filter((h) => h.lessonIntroduced <= n).map((h) => h.word.toLowerCase())),
    listed: new Set(lessons.filter((l) => l.lessonNumber <= n).flatMap((l) => l.decodableWords.map((w) => w.toLowerCase()))),
  };
}

function graphemesOk(w: string, c: DecodeContext): boolean {
  const tiles = segment(w);
  for (const t of tiles) {
    const g = t.g.toLowerCase();
    if (g.length > 1 && DOUBLES.has(g)) { if (!c.opts.has(g[0])) return false; continue; }
    if (!c.opts.has(g)) return false;
  }
  const m = w.match(/([aeiou])[^aeiou]e$/);
  if (m && tiles.length >= 3 && tiles[tiles.length - 1].g === "e" && !c.opts.has(`${m[1]}_e`)) return false;
  return true;
}

/** Is a lowercase word decodable with what lesson n has taught? */
export function decodable(w: string, c: DecodeContext, depth = 0): boolean {
  if (!w) return true;
  if (c.hearts.has(w) || c.listed.has(w) || graphemesOk(w, c)) return true;
  if (depth > 1) return false;
  for (const s of SUFFIXES) {
    if (!w.endsWith(s) || w.length - s.length < 2 || !c.opts.has(s)) continue;
    const base = w.slice(0, -s.length);
    const bases = [base, `${base}e`, base.replace(/(.)\1$/, "$1"), base.replace(/i$/, "y")];
    if (bases.some((b) => decodable(b, c, depth + 1))) return true;
  }
  for (const p of PREFIXES) if (w.startsWith(p) && c.opts.has(p) && decodable(w.slice(p.length), c, depth + 1)) return true;
  return false;
}

/** Words in a sentence that lesson n cannot decode. Capitalized names are allowed. */
export function undecodableWords(sentence: string, c: DecodeContext, names: Set<string>): string[] {
  const out: string[] = [];
  const toks = sentence.split(/\s+/).filter(Boolean);
  toks.forEach((raw, i) => {
    const word = raw.replace(/[^A-Za-z']/g, "").replace(/'/g, "");
    if (!word) return;
    const start = i === 0 || /[.!?:]["”]?$/.test(toks[i - 1]) || /^["“]/.test(raw);
    if (/^[A-Z]/.test(word) && word !== "I" && (!start || names.has(word))) return;
    if (!decodable(word.toLowerCase(), c)) out.push(word.toLowerCase());
  });
  return out;
}

/** Capitalized names: capitalized mid-sentence anywhere, or listed capitalized as decodable words. */
export function knownNames(lessons: UFLILesson[]): Set<string> {
  const s = new Set<string>();
  for (const l of lessons) {
    for (const w of l.decodableWords) if (/^[A-Z]/.test(w)) s.add(w);
    const toks = l.practiceSentence.split(/\s+/);
    toks.forEach((t, i) => {
      const w = t.replace(/[^A-Za-z]/g, "");
      if (i > 0 && /^[A-Z]/.test(w) && w !== "I" && !/[.!?:]["”]?$/.test(toks[i - 1]) && !/^["“]/.test(t)) s.add(w);
    });
  }
  return s;
}
