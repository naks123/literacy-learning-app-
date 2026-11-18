// The order of play for one lesson (plan WS5 item 2). Pure: given a lesson number and a profile,
// it returns the same steps every time, so a lesson can be resumed exactly.
//
// Order: intro, review warm-up (up to 3 due items), sound rounds (up to 2), blend rounds (up to 2),
// Read It (up to 2, when the data has it), trace (only if the data has a letter), build (up to 2),
// every heart word of the lesson (each with a check), the sentence, done.
// Hard cap: 14 interactive items. Trim review first, then the second blend, then the second build
// word. Heart words trimmed past that go into review at box 0 (`trimmedHearts`).

import { DEFAULT_PHONEMES } from "../curriculum/phonemes";
import { segment } from "../curriculum/segment";
import { STROKES } from "../curriculum/strokes";
import { GAMES, HEART_WORDS, LESSONS, game, heartWordsFor, lesson, picture } from "../curriculum/data";
import type { BlendRound, BuildWord, HeartWord, LessonGame, SoundRound, Tile, UFLILesson } from "../../types/curriculum";
import { dueItems, itemKind, itemValue, type ItemId, type ReviewSource } from "./review";

// ---------- optional curriculum fields (plan 2.1, WS1 follow-up). Read defensively. ----------
/** WS1 adds `alsoCorrect`: other spellings of the same sound that also count. */
export type SoundRoundX = SoundRound & { alsoCorrect?: string[] };
/** WS1 adds canonical `phonemes` and a `pictured` flag. */
export type BlendRoundX = BlendRound & { phonemes?: string[]; pictured?: boolean };
/** WS1's ReadRound (plan 2.1). Defined here until it lands in src/types/curriculum.ts. */
export interface ReadRound { word: string; tiles: Tile[]; mode: "picture" | "listen"; choices: string[] }
/** WS1's LessonIntro (plan 2.1). */
export interface LessonIntro { kind: "newSound" | "review" | "rule"; show: string; phonemeIds: string[]; keyword: string | null; kidLine: string }
export type SentenceCfg = Extract<LessonGame["game3Bubbles"], { kind: "sentence" }>;
export type PictureTapCfg = Extract<LessonGame["game3Bubbles"], { kind: "pictureTap" }>;

export const readRoundsOf = (g: LessonGame): ReadRound[] => (g.game1Audio as { readRounds?: ReadRound[] }).readRounds ?? [];
export const introOf = (n: number): LessonIntro | undefined => (lesson(n) as { intro?: LessonIntro }).intro;

export const MAX_ITEMS = 14;

// ---------- small helpers ----------
const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
/** Deterministic Fisher-Yates seeded from a string. */
export function shuffle<T>(arr: readonly T[], seed: string): T[] {
  let x = hash(seed) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  const b = [...arr];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** "/k/ (as in kit)" to "/k/"; null when it is not a phoneme id (rule lessons have prose here). */
export function phonemeId(p: string | undefined): string | null {
  const c = (p ?? "").replace(/\s*\([^)]*\)/g, "").trim();
  return /^\/[^/\s]+\/$/.test(c) ? c : null;
}

const taughtCache = new Map<number, Set<string>>();
/** Every grapheme taught in lessons 1..n. */
export function taughtThrough(n: number): Set<string> {
  let s = taughtCache.get(n);
  if (!s) {
    s = new Set(LESSONS.filter((l) => l.lessonNumber <= n).flatMap((l) => l.targetGraphemes.map((g) => g.toLowerCase())));
    taughtCache.set(n, s);
  }
  return s;
}

/** The lesson's own grapheme to phoneme map, so tiles use the sound being taught. */
export function targetPhonemes(n: number): Record<string, string> {
  const l = lesson(n);
  const id = phonemeId(l.phoneme);
  return id ? Object.fromEntries(l.targetGraphemes.map((g) => [g.toLowerCase(), id])) : {};
}

/** The separate sounds of a word as phoneme ids, using only graphemes taught by lesson n. */
export function phonemesOf(word: string, n: number): string[] {
  return segment(word, { taught: taughtThrough(n), targetPhonemes: targetPhonemes(n) }).map((t) => t.p).filter(Boolean);
}

/** Words a child may see in print: WS1's `kidWords` (blocklist applied) when present, else the decodable list. */
export const kidWordsOf = (l: UFLILesson): string[] => (l as UFLILesson & { kidWords?: string[] }).kidWords ?? l.decodableWords;

let knownCache: Map<string, string[]> | null = null;
/**
 * A word's sounds as WS1 wrote them in the data: a blend round's `phonemes`, else a Read It or
 * Build It word's tile sounds. Undefined when the data never spells the word out.
 */
export function knownPhonemes(word: string): string[] | undefined {
  if (!knownCache) {
    const m = new Map<string, string[]>();
    const put = (w: string, ps: string[] | undefined) => {
      const k = w.toLowerCase();
      const given = (ps ?? []).filter((p) => p && p.trim()); // a split digraph's silent e has no sound
      const clean = given.map((p) => phonemeId(p)).filter((p): p is string => !!p);
      if (!m.has(k) && clean.length && clean.length === given.length) m.set(k, clean);
    };
    for (const g of GAMES) for (const r of g.game1Audio.blendRounds as BlendRoundX[]) put(r.target, r.phonemes);
    for (const g of GAMES) {
      for (const r of readRoundsOf(g)) put(r.word, r.tiles.map((t) => t.p));
      for (const b of g.game2TraceBuild.buildWords) put(b.word, b.tiles.map((t) => t.p));
    }
    knownCache = m;
  }
  return knownCache.get(word.toLowerCase());
}

/** The sounds to play for a blend: the round's own, else the data's, else taught-aware segmentation. */
export const blendPhonemes = (word: string, n: number, own?: string[]): string[] =>
  own?.length ? own : knownPhonemes(word) ?? phonemesOf(word, n);

const isWord = (w: string) => /^[a-z]+$/i.test(w);

/** Three printed choices for a heart-word check: the word and two look-alikes the child has met. */
export function heartCheckChoices(hw: HeartWord, n: number, seed: string): string[] {
  const target = hw.word.toLowerCase();
  const ok = (w: string) => isWord(w) && w.toLowerCase() !== target;
  const near = (w: string) => Math.abs(w.length - hw.word.length) <= 1;
  const sameLesson = heartWordsFor(hw.lessonIntroduced).map((h) => h.word);
  const earlier = HEART_WORDS.filter((h) => h.lessonIntroduced < Math.max(n, hw.lessonIntroduced) && h.wordId !== hw.wordId).map((h) => h.word);
  const decodable = LESSONS.filter((l) => l.lessonNumber <= n).flatMap(kidWordsOf);
  const pools = [sameLesson.filter(ok), shuffle(earlier.filter((w) => ok(w) && near(w)), seed), shuffle(decodable.filter((w) => ok(w) && near(w)), seed), shuffle([...earlier, ...decodable].filter(ok), seed),
    // Very early lessons: any other heart word, as a print look-alike to tell apart.
    shuffle(HEART_WORDS.map((h) => h.word).filter((w) => ok(w) && near(w)), seed), shuffle(HEART_WORDS.map((h) => h.word).filter(ok), seed)];
  const out: string[] = [];
  for (const pool of pools) for (const w of pool) if (out.length < 2 && !out.some((o) => o.toLowerCase() === w.toLowerCase())) out.push(w);
  return shuffle([hw.word, ...out], `${seed}-h`);
}

// ---------- review items rendered as rounds ----------
export type ReviewRound =
  | { kind: "sound"; round: SoundRoundX }
  | { kind: "blend"; round: BlendRoundX; phonemes: string[] }
  | { kind: "heart"; hw: HeartWord; choices: string[] };

function soundPhonemeFor(g: string, from: number): string | null {
  for (let k = from; k >= 1; k--) {
    const r = game(k).game1Audio.soundRounds.find((x) => x.correct === g);
    if (r) return phonemeId(r.phoneme);
    const l = lesson(k);
    if (l.targetGraphemes.includes(g) && phonemeId(l.phoneme)) return phonemeId(l.phoneme);
  }
  return phonemeId(DEFAULT_PHONEMES[g]);
}

/** A review item as a playable round, or null when it cannot be shown fairly. `from` is the item's lesson. */
export function reviewRound(id: ItemId, n: number, from: number, seed: string): ReviewRound | null {
  const v = itemValue(id);
  const kind = itemKind(id);
  if (kind === "h") {
    const hw = HEART_WORDS.find((h) => h.wordId === v);
    return hw ? { kind: "heart", hw, choices: heartCheckChoices(hw, n, seed) } : null;
  }
  if (kind === "g") {
    const ph = soundPhonemeFor(v, from);
    if (!ph) return null;
    const pool = [...taughtThrough(n - 1)].filter((d) => d !== v && /^[a-z]+$/.test(d) && DEFAULT_PHONEMES[d] && DEFAULT_PHONEMES[d] !== ph);
    const distractors = shuffle(pool, seed).slice(0, 2);
    return distractors.length ? { kind: "sound", round: { correct: v, distractors, phoneme: ph, alsoCorrect: [] } } : null;
  }
  const word = v.toLowerCase();
  const seen = GAMES.filter((g) => g.lessonNumber < n).flatMap((g) => [
    ...g.game1Audio.blendRounds.flatMap((r) => [r.target, ...r.distractors]),
    ...g.game2TraceBuild.buildWords.map((b) => b.word),
  ]);
  const cands = [...new Set([...seen, ...LESSONS.filter((l) => l.lessonNumber < n).flatMap(kidWordsOf)].map((w) => w.toLowerCase()))]
    .filter((w) => isWord(w) && w !== word && Math.abs(w.length - word.length) <= 1);
  // Prefer pictured look-alikes so the round can be all pictures for a pre-reader.
  const pictured = picture(word) ? cands.filter((w) => picture(w)) : [];
  const distractors = (pictured.length >= 2 ? shuffle(pictured, seed) : shuffle(cands, seed)).slice(0, 2);
  if (!distractors.length) return null;
  return { kind: "blend", round: { target: word, distractors }, phonemes: blendPhonemes(word, from) };
}

// ---------- the plan ----------
interface Base { key: string; itemId?: ItemId; seed: string }
export type PlanStep =
  | (Base & { kind: "intro" })
  | (Base & { kind: "review"; itemId: ItemId; review: ReviewRound })
  | (Base & { kind: "sound"; itemId: ItemId; round: SoundRoundX })
  | (Base & { kind: "blend"; itemId: ItemId; round: BlendRoundX; phonemes: string[] })
  | (Base & { kind: "read"; itemId: ItemId; round: ReadRound })
  | (Base & { kind: "trace"; letter: string })
  | (Base & { kind: "build"; itemId: ItemId; word: BuildWord })
  | (Base & { kind: "heart"; itemId: ItemId; hw: HeartWord; choices: string[] })
  | (Base & { kind: "sentence"; cfg: SentenceCfg })
  | (Base & { kind: "pictureTap"; cfg: PictureTapCfg })
  | (Base & { kind: "done" });
export type StepKind = PlanStep["kind"];

/** Interactive items count toward the cap of 14. */
export const isInteractive = (s: PlanStep) => s.kind !== "intro" && s.kind !== "done";
/** New-content answers decide mastery. Review is spaced practice; tracing is a motor skill, recorded but not gating. */
export const isScored = (s: PlanStep) => isInteractive(s) && s.kind !== "review" && s.kind !== "trace";

/** Progress pennants: Listen, Read and Write, Sentence. Done is past all three. */
export const PENNANTS = ["Listen", "Read and Write", "Sentence"] as const;
export function pennantOf(kind: StepKind): number {
  switch (kind) {
    case "intro": case "review": case "sound": case "blend": return 0;
    case "read": case "trace": case "build": case "heart": return 1;
    case "sentence": case "pictureTap": return 2;
    default: return 3;
  }
}

export interface PlanProfile extends ReviewSource {
  lessonAttempts?: Record<number, { tries: number; missed?: ItemId[] }>;
}
export interface PlanOptions {
  /** 1 for the first run of this lesson. Defaults to finished tries + 1. */
  attempt?: number;
  /** Fix the review items (used on resume so the plan does not shift). */
  reviewIds?: ItemId[];
  /** Items to lead with (missed last time). */
  lead?: ItemId[];
}
export interface LessonPlan {
  lesson: number;
  attempt: number;
  steps: PlanStep[];
  reviewIds: ItemId[];
  lead: ItemId[];
  /** Heart words cut by the cap: send these to review at box 0. */
  trimmedHearts: ItemId[];
}

export function buildLessonPlan(n: number, profile: PlanProfile, opts: PlanOptions = {}): LessonPlan {
  const num = Math.min(Math.max(Math.round(n) || 1, 1), 128);
  const cfg = game(num);
  const prev = profile.lessonAttempts?.[num];
  const attempt = opts.attempt ?? (prev?.tries ?? 0) + 1;
  const seed = `${num}-${attempt}`;
  const lead = opts.lead ?? prev?.missed ?? [];
  const at = (key: string) => `${seed}-${key}`;

  const sound = cfg.game1Audio.soundRounds.slice(0, 2).map((round, i): PlanStep => ({ kind: "sound", key: `sound:${i}`, seed: at(`sound:${i}`), itemId: `g:${round.correct}`, round }));
  const blend = (cfg.game1Audio.blendRounds as BlendRoundX[]).slice(0, 2).map((round, i): PlanStep => ({
    kind: "blend", key: `blend:${i}`, seed: at(`blend:${i}`), itemId: `w:${round.target.toLowerCase()}`, round,
    phonemes: blendPhonemes(round.target, num, round.phonemes),
  }));
  const read = readRoundsOf(cfg).slice(0, 2).map((round, i): PlanStep => ({ kind: "read", key: `read:${i}`, seed: at(`read:${i}`), itemId: `w:${round.word.toLowerCase()}`, round }));
  const trace = cfg.game2TraceBuild.traceLetters.filter((c) => STROKES[c]).slice(0, 1).map((letter): PlanStep => ({ kind: "trace", key: `trace:${letter}`, seed: at("trace"), letter }));
  const build = cfg.game2TraceBuild.buildWords.slice(0, 2).map((word, i): PlanStep => ({ kind: "build", key: `build:${i}`, seed: at(`build:${i}`), itemId: `w:${word.word.toLowerCase()}`, word }));
  const hearts = heartWordsFor(num).map((hw): PlanStep => ({ kind: "heart", key: `heart:${hw.wordId}`, seed: at(hw.wordId), itemId: `h:${hw.wordId}`, hw, choices: heartCheckChoices(hw, num, at(hw.wordId)) }));
  const last: PlanStep[] = cfg.game3Bubbles.kind === "sentence"
    ? [{ kind: "sentence", key: "sentence", seed: at("sentence"), cfg: cfg.game3Bubbles }]
    : [{ kind: "pictureTap", key: "pictureTap", seed: at("pictureTap"), cfg: cfg.game3Bubbles }];

  // Review: due items from earlier finished lessons, never something this lesson teaches anyway.
  const fresh = new Set([...sound, ...blend, ...read, ...build, ...hearts].map((s) => s.itemId));
  const reviewIds = (opts.reviewIds ?? dueItems(profile, num, 3)).filter((id) => !fresh.has(id));
  const review: PlanStep[] = [];
  for (const id of reviewIds) {
    const r = reviewRound(id, num, profile.items?.[id]?.lastLesson ?? num - 1, at(`review:${id}`));
    if (r) review.push({ kind: "review", key: `review:${id}`, seed: at(`review:${id}`), itemId: id, review: r });
  }

  // The cap, in the plan's trim order.
  const count = () => review.length + sound.length + blend.length + read.length + trace.length + build.length + hearts.length + last.length;
  while (count() > MAX_ITEMS && review.length) review.pop();
  if (count() > MAX_ITEMS && blend.length > 1) blend.pop();
  if (count() > MAX_ITEMS && build.length > 1) build.pop();
  const trimmed: PlanStep[] = [];
  while (count() > MAX_ITEMS && hearts.length > 1) trimmed.unshift(hearts.pop()!);
  if (count() > MAX_ITEMS && read.length > 1) read.pop();
  if (count() > MAX_ITEMS && sound.length > 1) sound.pop();

  let practice = [...review, ...sound, ...blend, ...read, ...trace, ...build, ...hearts, ...last];
  // A repeat leads with what was missed last time.
  if (lead.length) {
    const led = new Set(lead);
    practice = [...practice.filter((s) => s.itemId && led.has(s.itemId)), ...practice.filter((s) => !(s.itemId && led.has(s.itemId)))];
  }

  return {
    lesson: num,
    attempt,
    steps: [{ kind: "intro", key: "intro", seed: at("intro") }, ...practice, { kind: "done", key: "done", seed: at("done") }],
    reviewIds: review.map((s) => s.itemId!),
    lead,
    trimmedHearts: trimmed.map((s) => s.itemId!),
  };
}

/** Items in a plan, counted the way the cap counts them. */
export const interactiveCount = (plan: LessonPlan) => plan.steps.filter(isInteractive).length;

// ---------- skills and resume ----------
export type SkillName = "letterSounds" | "blending" | "handwriting" | "spelling" | "sentences" | "heartWords";

/** Which skill an answer counts toward (grown-up reports). */
export function skillOf(step: PlanStep): SkillName {
  switch (step.kind) {
    case "sound": case "pictureTap": return "letterSounds";
    case "blend": case "read": return "blending";
    case "build": return "spelling";
    case "heart": return "heartWords";
    case "sentence": return "sentences";
    case "trace": return "handwriting";
    case "review": return step.review.kind === "sound" ? "letterSounds" : step.review.kind === "heart" ? "heartWords" : "blending";
    default: return "letterSounds";
  }
}

export interface ResumeState { lesson: number; stepIndex: number; attempt?: number; reviewIds?: ItemId[]; lead?: ItemId[]; results?: Record<string, boolean> }
export interface ResumeProfile extends PlanProfile { resume?: ResumeState | null }

/** True when the child left this lesson part way and should be asked "Keep going, or start over?". */
export const canResume = (n: number, p: ResumeProfile) => !!p.resume && p.resume.lesson === n && p.resume.stepIndex > 0;

/**
 * The exact run to pick back up: the same plan (same attempt, review items and lead), the step the
 * child was on, and the answers already given. Never lands on "done" (that step finishes the run).
 */
export function resumeRun(n: number, p: ResumeProfile): { plan: LessonPlan; idx: number; results: Record<string, boolean> } | null {
  const r = p.resume;
  if (!r || !canResume(n, p)) return null;
  const plan = buildLessonPlan(n, p, { attempt: r.attempt, reviewIds: r.reviewIds, lead: r.lead });
  const keys = new Set(plan.steps.map((s) => s.key));
  const results = Object.fromEntries(Object.entries(r.results ?? {}).filter(([k]) => keys.has(k)));
  return { plan, idx: Math.min(Math.max(1, r.stepIndex), plan.steps.length - 2), results };
}

/** The resume point to save after reaching step `idx` of `plan`. */
export const resumePoint = (plan: LessonPlan, idx: number, results: Record<string, boolean>): ResumeState => ({
  lesson: plan.lesson, stepIndex: idx, attempt: plan.attempt, reviewIds: plan.reviewIds, lead: plan.lead, results: { ...results },
});
