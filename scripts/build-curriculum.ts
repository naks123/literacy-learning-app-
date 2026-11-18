/* Reads data/Early Literacy App Lesson Plan.xlsx and writes typed JSON into src/data/.
 * Run: npm run data:build. See docs/BUILD_PROMPT.md Section 5 and amendments B and C. */
import * as fs from "node:fs";
import * as path from "node:path";
import * as XLSX from "xlsx";
import { z } from "zod";
import type {
  ActivityType, AvatarTier, BlendRound, BuildWord, ConceptKind, GradeBand, HeartWord, LessonGame, LessonIntro, ReadRound, SoundRound, Tile, UFLILesson,
} from "../src/types/curriculum";
import { MULTI_GRAPHEMES, VCE, segment } from "../src/lib/curriculum/segment";
import { LONG_VOWEL, PHONEME_INFO, phonemeIdsFor } from "../src/lib/curriculum/phonemes";
import {
  type Denylist, type LessonSoundOverride, SoundBook, checkCurriculum, defaultSound, deniedBase, deniedIn, hasFocus,
  isAffix, lessonSounds, normG, taughtOptions,
} from "./curriculum-rules";

const ROOT = path.resolve(__dirname, "..");
const XLSX_PATH = path.join(ROOT, "data", "Early Literacy App Lesson Plan.xlsx");
const OUT = path.join(ROOT, "src", "data");
const report: string[] = [];
const warn = (m: string) => report.push(`- ${m}`);

// Lesson length caps (data/overrides/lesson-length.json). Applied by slicing AFTER generation so the seeded
// random stream, and every surviving round's distractors, stay identical.
const LengthSchema = z.object({
  soundRounds: z.number().int().min(1).default(2), blendRounds: z.number().int().min(1).default(1),
  traceLetters: z.number().int().min(1).default(1), buildWords: z.number().int().min(1).default(1),
  heartWords: z.number().int().min(1).default(2), readRounds: z.number().int().min(0).default(2),
}).strict();
const LENGTH_PATH = path.join(ROOT, "data", "overrides", "lesson-length.json");
const LEN = LengthSchema.parse(fs.existsSync(LENGTH_PATH) ? JSON.parse(fs.readFileSync(LENGTH_PATH, "utf8")) : {});

// ---------- helpers ----------
type Row = Record<string, unknown>;
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
const list = (v: unknown, sep: string) => str(v) ? str(v).split(sep).map((s) => s.trim()).filter(Boolean) : [];

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = <T,>(a: T[], rnd: () => number) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const uniq = <T,>(a: T[]) => [...new Set(a)];

function readJson<T>(rel: string, fallback: T): T {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as T) : fallback;
}

// ---------- overrides ----------
const DENY = readJson<Denylist>("data/overrides/denylist.json", { words: [], pictures: [] });
const SOUND_OV = readJson<Record<string, LessonSoundOverride>>("data/overrides/lesson-sounds.json", {});
const SENTENCE_OV = readJson<Record<string, { sentence?: string; reason: string; allow?: string[] }>>("data/overrides/sentences.json", {});
const HEART_OV = readJson<Record<string, { irregular?: string; kidTip?: string; practiceSentence?: string }>>("data/overrides/heart-words.json", {});
const KID_EXCLUDE = readJson<{ exclude: Record<string, string> }>("data/overrides/kid-words.json", { exclude: {} }).exclude;
const INTRO_LINES = readJson<Record<string, string>>("data/overrides/intros.json", {});
const SYNONYMS = readJson<{ pairs: string[][] }>("data/overrides/picture-synonyms.json", { pairs: [] }).pairs;
/** Drop denied words, noting each in the build report. */
const allowed = (where: string) => (w: string) => {
  const d = deniedBase(w, DENY);
  if (d) warn(`${where}: dropped "${w}" (denylist: ${d})`);
  return !d;
};

// ---------- read sheets ----------
const wb = XLSX.readFile(XLSX_PATH);
const sheet = (name: string) => {
  const ws = wb.Sheets[name];
  if (!ws) throw new Error(`Missing sheet ${name}`);
  return XLSX.utils.sheet_to_json<Row>(ws, { defval: null });
};

// ---------- avatars ----------
const VIBRANT: Record<number, [string, string]> = {
  1: ["#2F80FF", "Crayon Meadow"], 2: ["#FF4FA3", "Bunny Burrow"], 3: ["#00C2B3", "Puppy Park"],
  4: ["#2FD65A", "Leafy Garden"], 5: ["#6C5CFF", "Detective Den"], 6: ["#FF8A00", "Storybook Tree"],
  7: ["#9B4DFF", "Moonlit Library"], 8: ["#00B67A", "Crystal Cove"], 9: ["#FFC300", "Champion Savanna"],
};
const avatars: AvatarTier[] = sheet("AVATAR_LEVELS_PROGRESSION").map((r) => {
  const level = Number(r["Level (INT)"]);
  return {
    level,
    name: str(r["Avatar Title"]),
    character: str(r["Character Type"]),
    startingLesson: Number(r["Starting_Lesson"]),
    endingLesson: Number(r["Ending_Lesson"]),
    lessonCount: Number(r["Lesson_Count"]),
    requiredXP: Number(r["XP Threshold"]),
    badgeName: str(r["Badge_Name"]),
    themeColorOriginal: str(r["Theme Hex Color"]),
    themeColor: VIBRANT[level][0],
    habitat: VIBRANT[level][1],
    literacyStage: str(r["Target Literacy Stage"]),
    unlockedMechanics: list(r["Unlocked Game Mechanics"], ","),
  };
});

// ---------- lessons ----------
const KNOWN = new Set<string>([
  ..."abcdefghijklmnopqrstuvwxyz".split(""), ...MULTI_GRAPHEMES, ...VCE, "_ce", "_ge",
]);
const PURE_LIST = /^[a-z_-]+(\s*,\s*[a-z_-]+)*(\s*\(.*\))?$/i;

function parseConcept(concept: string): { targets: string[]; kind: ConceptKind } {
  const lower = concept.toLowerCase();
  const pure = PURE_LIST.test(concept.trim());
  const tokens = lower.match(/[a-z_-]+/g) ?? [];
  const targets = uniq(tokens.filter((t) => {
    if (/^-[a-z]+$|^[a-z]+-$/.test(t)) return true; // affix
    if (!KNOWN.has(t)) return false;
    return t.length > 1 || pure;
  }));
  // "r (Part 2: r-blends)" style: keep only the leading grapheme
  if (pure && /\(part/i.test(concept)) return { targets: [tokens[0] ?? ""], kind: "grapheme" };
  if (targets.length) {
    return { targets, kind: targets.every((t) => t.includes("-")) ? "morphology" : "grapheme" };
  }
  if (/syllab|compound/.test(lower)) return { targets, kind: "syllables" };
  if (/affix|suffix|prefix/.test(lower)) return { targets, kind: "morphology" };
  if (/review|practice|vc/.test(lower)) return { targets, kind: "review" };
  return { targets, kind: "rule" };
}

const GRADE: Record<string, GradeBand> = { K: "K", "K–1": "K–1", "K-1": "K–1", "1": "1", "1–2": "1–2", "1-2": "1–2", "2": "2" };
const ACTIVITIES = new Set<ActivityType>([
  "Sound Pop", "Letter Tracing", "Blending Slider", "Tap & Spell", "Blend Builder", "Word Chains", "Digraph Detective",
  "Heart Word Flash", "Magic E Wand", "Syllable Slicer", "Bossy R Barnyard", "Word Ladder", "Team Vowel Glider",
  "Decodable Reader", "Review Boss Battle", "Prefix/Suffix Forge", "Fluency Trial",
]);

const LessonSchema = z.object({
  id: z.string().regex(/^UFLI-\d{3}$/), lessonNumber: z.number().int().min(1).max(128),
  gradeBand: z.enum(["K", "K–1", "1", "1–2", "2"]), unitName: z.string().min(1), avatarLevel: z.number().int().min(1).max(9),
  avatarTitle: z.string(), concept: z.string(), phoneme: z.string(), decodableWords: z.array(z.string()),
  heartWords: z.array(z.string()), practiceSentence: z.string().min(1), activityType: z.string(),
  subLessons: z.array(z.string()).min(1), targetGraphemes: z.array(z.string()),
  conceptKind: z.enum(["grapheme", "review", "syllables", "morphology", "rule"]), soundOnly: z.boolean(), exampleWords: z.array(z.string()),
});

const lessons: UFLILesson[] = sheet("UFLI_SCOPE_SEQUENCE_128").map((r) => {
  const n = Number(r["Lesson_Number"]);
  const concept = str(r["Concept_Grapheme"]);
  const { targets, kind } = parseConcept(concept);
  const act = str(r["Primary_Activity_Type"]) as ActivityType;
  if (!ACTIVITIES.has(act)) throw new Error(`Lesson ${n}: unknown activity ${act}`);
  const grade = GRADE[str(r["Grade_Band"])];
  if (!grade) throw new Error(`Lesson ${n}: bad grade band ${str(r["Grade_Band"])}`);
  const soundOnly = n === 1;
  const ov = SOUND_OV[String(n)];
  const sentence = SENTENCE_OV[String(n)]?.sentence ?? str(r["Decodable_Practice_Sentence"]);
  if (deniedIn(sentence, DENY).length) throw new Error(`Lesson ${n}: practice sentence has a denied word; add data/overrides/sentences.json`);
  const lesson: UFLILesson = {
    id: str(r["Lesson_ID"]), lessonNumber: n, gradeBand: grade, unitName: str(r["Unit_Name"]),
    avatarLevel: Number(r["Avatar_Level"]), avatarTitle: str(r["Avatar_Title"]), concept,
    // /ū/ is retired (2.1): long u is /yū/, the moon sound is /oo/ (set per lesson in lesson-sounds.json)
    phoneme: ov?.phoneme ?? str(r["Target_Phoneme"]).replace(/\/ū\//g, "/yū/"),
    decodableWords: soundOnly ? [] : list(r["Decodable_Words_List"], ",").filter(allowed(`Lesson ${n} words`)),
    heartWords: list(r["Heart_Words"], ","),
    practiceSentence: sentence,
    activityType: act, subLessons: list(r["Sub_Lessons"], "|"),
    targetGraphemes: targets, conceptKind: kind, soundOnly,
    exampleWords: soundOnly ? ["apple", "ant", "alligator"] : [],
  };
  lesson.kidWords = lesson.decodableWords.filter((w) => !KID_EXCLUDE[w.toLowerCase()]);
  LessonSchema.parse(lesson);
  if (!targets.length) warn(`Lesson ${n} "${concept}": descriptive concept → ${kind}`);
  return lesson;
}).sort((a, b) => a.lessonNumber - b.lessonNumber);

// ---------- heart words ----------
/** Kid-safe notation: teacher notes removed, the main grapheme's mapping first ("e → /ŭ/"). */
function kidNotation(raw: string, primary: string): string {
  const book = /as in book/.test(raw);
  const parts = raw
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*(decodable after|after) L\d+/g, "")
    .replace(/\s*as in book/g, "")
    .replace(/\s*in a closed syllable/g, "")
    .split(/[,;]\s*/).map((x) => x.trim()).filter(Boolean)
    .map((x) => (book ? x.replace("/oo/", "/ŏŏ/") : x));
  const arrow = (x: string) => x.includes("→");
  const rank = (x: string) => (arrow(x) ? 0 : 2) - (x.startsWith(`${primary} `) ? 1 : 0);
  return [...parts].sort((a, b) => rank(a) - rank(b)).join(", ");
}
/** Plain-words tip spoken and shown to kids: "In the, the e says uh." */
function kidTipFor(word: string, notation: string): string {
  // Device voices cannot say the book vowel alone, so the tip names it by its keyword.
  const say = (p: string) => (p === "/ŏŏ/" ? "the sound in book" : PHONEME_INFO[p]?.sayAs ?? "");
  const bits = notation.split(/,\s*/).map((x) => {
    const m = x.match(/^(\S+)\s*→\s*(\/[^/]+\/)/);
    if (m) {
      if (!say(m[2])) throw new Error(`Heart word ${word}: no spoken entry for ${m[2]}`);
      return `the ${m[1]} says ${say(m[2])}`;
    }
    return `the ${x}`;
  });
  return `In ${word}, ${bits.join(" and ")}.`;
}

const heartWords: HeartWord[] = sheet("HEART_WORDS_REGISTRY").map((r) => {
  const word = str(r["Heart_Word"]);
  const graphemes = list(r["Irregular_Grapheme"], "|");
  const start = Number(r["Heart_Start_Index"]);
  const bda = str(r["Becomes_Decodable_At"]);
  const id = str(r["Word_ID"]);
  const spans: [number, number][] = [];
  const primary = graphemes[0] ?? "";
  if (word.slice(start - 1, start - 1 + primary.length).toLowerCase() === primary.toLowerCase()) {
    spans.push([start - 1, start - 1 + primary.length]);
  } else {
    warn(`Heart word ${id} "${word}": primary "${primary}" not at index ${start}`);
  }
  for (const g of graphemes.slice(1)) {
    let idx = word.toLowerCase().indexOf(g.toLowerCase());
    while (idx >= 0 && spans.some(([a, b]) => idx < b && idx + g.length > a)) {
      idx = word.toLowerCase().indexOf(g.toLowerCase(), idx + 1);
    }
    if (idx >= 0) spans.push([idx, idx + g.length]);
    else warn(`Heart word ${id} "${word}": secondary "${g}" not found`);
  }
  const raw = str(r["Irregular_Heart_Phoneme"]);
  const ov = HEART_OV[word.toLowerCase()] ?? {};
  const irregular = ov.irregular ?? kidNotation(raw, primary);
  const dash = (t: string) => t.replace(/\s*[—–]\s*/g, ": ").replace(/^:\s*$/, "");
  return {
    wordId: id, word, lessonIntroduced: Number(r["Lesson_Introduced"]),
    regularPhonemes: dash(str(r["Regular_Phonemes"])), irregularPhoneme: irregular,
    irregularGraphemes: graphemes, heartStartIndex: start,
    becomesDecodableAt: bda === "Never" ? "Never" : Number(bda),
    visualCue: dash(str(r["Visual_Cue_Prompt"])), practiceSentence: ov.practiceSentence ?? str(r["Practice_Sentence"]),
    avatarLevel: Number(r["Avatar_Level"]), heartSpans: spans,
    kidTip: ov.kidTip ?? kidTipFor(word, irregular),
    teacherNote: raw,
  };
});

// Every heart word gets taught: a lesson introduces at most LEN.heartWords. Extras move to the next
// lesson with room (the lesson's own words keep priority, carried words go oldest first).
{
  const sheetLesson = new Map(heartWords.map((h) => [h.wordId, h.lessonIntroduced]));
  const carry: HeartWord[] = [];
  for (const l of lessons) {
    const own = heartWords.filter((h) => sheetLesson.get(h.wordId) === l.lessonNumber);
    const here = own.slice(0, LEN.heartWords);
    carry.push(...own.slice(LEN.heartWords));
    while (here.length < LEN.heartWords && carry.length) here.push(carry.shift()!);
    for (const h of here) {
      const from = sheetLesson.get(h.wordId)!;
      if (from !== l.lessonNumber) {
        h.lessonIntroduced = l.lessonNumber;
        h.avatarLevel = l.avatarLevel;
        h.teacherNote += ` Planned for lesson ${from}; taught in lesson ${l.lessonNumber} so no lesson introduces more than ${LEN.heartWords} heart words.`;
        warn(`Heart word "${h.word}" moved from lesson ${from} to ${l.lessonNumber}`);
      }
    }
    l.heartWords = here.map((h) => h.word); // own words in sheet order, then carried ones
  }
  if (carry.length) throw new Error(`Heart words never scheduled: ${carry.map((h) => h.word).join(", ")}`);
  const order = new Map(lessons.flatMap((l) => l.heartWords.map((w, i) => [`${l.lessonNumber}:${w}`, i] as const)));
  heartWords.sort((a, b) => a.lessonIntroduced - b.lessonIntroduced || (order.get(`${a.lessonIntroduced}:${a.word}`)! - order.get(`${b.lessonIntroduced}:${b.word}`)!));
}

// ---------- pictures ----------
const pictures: Record<string, string> = Object.fromEntries(
  Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, "data/overrides/pictures.json"), "utf8")) as Record<string, string>)
    .map(([k, v]) => [k.trim().toLowerCase(), v] as const)
    .filter(([k, v]) => allowed("Pictures")(k) && !(DENY.pictures.includes(v) && (warn(`Pictures: dropped "${k}" (denied picture ${v})`), true))),
);
const PREFIX_BASES = new Set(readJson<{ _prefixBases?: string[] }>("data/overrides/segmentation.json", {})._prefixBases ?? []);
const segOverrides = Object.fromEntries(Object.entries(readJson<Record<string, unknown>>("data/overrides/segmentation.json", {}))
  .filter(([k]) => !k.startsWith("_"))) as Record<string, Tile[]>;

// ---------- game generation ----------
// Visually or aurally close graphemes that still make DIFFERENT sounds. Same-sound options are removed
// by SoundBook.canSay below, so they can never be offered against each other.
const CONFUSABLE = [
  ["b", "d", "p"], ["m", "n"], ["f", "v", "th"], ["s", "z", "sh"], ["ch", "sh", "th"], ["a", "e", "i", "o", "u"],
  ["ai", "ee", "oa", "ie"], ["ar", "or", "er"], ["oi", "ou"], ["t", "d"], ["c", "g"], ["k", "g"], ["g", "j"],
  ["ce", "ge", "c", "g"], ["tch", "dge"], ["ing", "ed", "s"], ["er", "est"], ["less", "ful"],
];
const AFFIX_POOL = ["s", "es", "ed", "ing", "er", "est", "ful", "less", "ly", "un", "re", "pre", "dis", "ness", "ment", "ish"];
const isName = (w: string) => /^[A-Z]/.test(w);
const clean = (w: string) => w.toLowerCase().replace(/[^a-z']/g, "");

function taughtUpTo(n: number): Set<string> {
  const s = new Set<string>();
  for (const l of lessons) {
    if (l.lessonNumber > n) break;
    for (const t of l.targetGraphemes) {
      s.add(t);
      if (t === "-all") s.add("ll");
      if (isAffix(t) && MULTI_GRAPHEMES.includes(normG(t))) s.add(normG(t)); // "-tion" lets segment() use "tion"
    }
    if (l.lessonNumber >= 42) ["ff", "ll", "ss", "zz"].forEach((g) => s.add(g));
  }
  return s;
}
function lettersTaughtUpTo(n: number): string[] {
  return uniq(lessons.filter((l) => l.lessonNumber <= n).flatMap((l) => l.targetGraphemes).filter((g) => !g.includes("-")));
}

function pickDistractors(correct: string, pool: string[], count: number, rnd: () => number): string[] {
  const conf = CONFUSABLE.filter((set) => set.includes(correct)).flat().filter((g) => g !== correct && pool.includes(g));
  const rest = pool.filter((g) => g !== correct && !conf.includes(g));
  return uniq([...shuffle(conf, rnd), ...shuffle(rest, rnd)]).slice(0, count);
}

function diffCount(a: string, b: string) {
  if (a.length !== b.length) return 99;
  let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

// What each grapheme is known to say, lesson by lesson (drives answer keys and same-sound checks).
const soundMaps = lessons.map((l) => lessonSounds(l, SOUND_OV[String(l.lessonNumber)]));
const SOUNDS = new SoundBook(soundMaps);

// Tile sound fixes that segment() cannot see (data/overrides/segmentation.json handles single words).
const VOICELESS = new Set(["p", "t", "k", "c", "ck", "f", "ff", "th", "s", "ss", "sh", "ch", "tch", "x"]);
const HISS = new Set(["s", "ss", "x", "z", "zz", "sh", "ch", "tch"]);
const NOT_ED = new Set(["bed", "red", "fed", "led", "wed", "shed", "sled", "bled", "fled", "sped", "bred"]);
const VOICED_TH = new Set(["the", "this", "that", "them", "then", "than", "these", "those", "there", "their", "they", "with", "though", "although", "other", "mother", "brother", "father"]);
const OW_LONG = new Set(["own", "grown", "shown", "blown", "known", "flown", "thrown", "bowl"]);
const OW_COW = new Set(["cow", "how", "now", "wow", "vow", "plow", "brow"]);
const OO_BOOK = new Set(["good", "wood", "stood", "hood", "foot", "wool", "soot"]);
const SINGLE_V = /^[aeiou]$/;
const VOWEL_TILE = /^(a|e|i|o|u|ai|ay|ee|ea|ey|oa|ow|oe|ie|igh|oo|ew|ui|ue|au|aw|oi|oy|ou|ar|or|er|ir|ur|air|are|ear|eir|ere|our|ore|eigh|aigh|augh|ough|ei|eu|le|tion|sion|ture|ild|old|ind|olt|ost)$/;
/** Consonant-led chunks that start a new syllable ("ta-ble", "mo-tion"). */
const CV_CHUNK = /^(le|tion|sion|ture)$/;
const PREFIX_SOUNDS: Record<string, string[]> = {
  un: ["/ŭ/", "/n/"], re: ["/r/", "/ē/"], pre: ["/p/", "/r/", "/ē/"], dis: ["/d/", "/ĭ/", "/s/"],
  bi: ["/b/", "/ī/"], tri: ["/t/", "/r/", "/ī/"], uni: ["/yū/", "/n/", "/ĭ/"],
};

const SUFFIXES_FOR_BASE = ["able", "ful", "ing", "est", "ly", "ed", "er", "es", "s"];
const isVowelTile = (t: Tile) => t.p !== "" && (VOWEL_TILE.test(t.g.toLowerCase()) || (t.g.toLowerCase() === "y" && (t.p === "/ī/" || t.p === "/ē/")));

/** Split off a taught prefix first, so "unkind" is un|kind, never u|nk|ind. */
function segmentWord(w: string, opts: Parameters<typeof segment>[1], taughtPrefixes: string[]): Tile[] {
  const lower = w.toLowerCase();
  const isBase = (rest: string) => PREFIX_BASES.has(rest)
    || SUFFIXES_FOR_BASE.some((x) => rest.endsWith(x) && [rest.slice(0, -x.length), `${rest.slice(0, -x.length)}e`].some((b) => PREFIX_BASES.has(b)));
  const pre = taughtPrefixes.filter((p) => lower.startsWith(p) && isBase(lower.slice(p.length))).sort((a, b) => b.length - a.length)[0];
  if (!pre || opts?.overrides?.[lower]) return segment(w, opts);
  const head = w.slice(0, pre.length).split("").map((g, i) => ({ g, p: PREFIX_SOUNDS[pre]?.[i] ?? defaultSound(g) }));
  return [...head, ...segment(w.slice(pre.length), opts)];
}

function fixTiles(word: string, input: Tile[]): Tile[] {
  const tiles = input.map((t) => ({ ...t }));
  const w = word.toLowerCase();
  const g = (i: number) => tiles[i]?.g.toLowerCase() ?? "";
  const last = tiles.length - 1;
  tiles.forEach((t, i) => {
    const x = g(i);
    if (x === "c" && /^[eiy]/.test(g(i + 1))) t.p = "/s/"; // soft c
    if (x === "th" && VOICED_TH.has(w)) t.p = "/TH/";
    if (x === "a" && g(i + 1) === "ll" && (i + 1 === last || /^(e|s|i)/.test(g(i + 2)))) t.p = "/aw/"; // ball, taller
    if (x === "o" && g(i + 1) === "ll" && i + 1 === last) t.p = "/ō/"; // roll, troll
    if (x === "ow") t.p = OW_COW.has(w) || (/^[dln]/.test(g(i + 1)) && !OW_LONG.has(w)) ? "/ow/" : "/ō/";
    if (x === "oo" && ((g(i + 1) === "k" && w !== "spook") || OO_BOOK.has(w))) t.p = "/ŏŏ/";
  });
  // y changed to i: happier, babies, puppies (but cried, flies keep /ī/)
  tiles.forEach((t, i) => { if (g(i) === "ie" && i > 0 && tiles.slice(0, i).some(isVowelTile) && /^(r|s|st|d)?$/.test(tiles.slice(i + 1).map((x) => x.g).join(""))) t.p = "/ē/"; });
  // final y after a consonant: "fly" says eye, "happy" says ee
  if (last >= 1 && g(last) === "y" && !SINGLE_V.test(g(last - 1)) && !VOWEL_TILE.test(g(last - 1))) {
    tiles[last].p = tiles.slice(0, last).some(isVowelTile) ? "/ē/" : "/ī/";
  }
  // endings
  if (last >= 2 && g(last) === "d" && g(last - 1) === "e" && w.length >= 5 && !NOT_ED.has(w)) {
    const prev = g(last - 2);
    if (prev === "t" || prev === "d") tiles[last - 1].p = "/ĭ/";
    else {
      tiles[last - 1].p = "";
      tiles[last].p = VOICELESS.has(prev) ? "/t/" : "/d/";
      const v = last - 3; // smiled: the i stays long because of the silent e
      if (v >= 1 && SINGLE_V.test(g(v)) && prev.length === 1 && !VOWEL_TILE.test(prev) && !SINGLE_V.test(g(v - 1))) tiles[v].p = LONG_VOWEL[g(v)];
    }
  } else if (last >= 2 && g(last) === "s" && g(last - 1) === "e" && HISS.has(g(last - 2))) {
    tiles[last - 1].p = "/ĭ/"; tiles[last].p = "/z/";
  } else if (last >= 1 && g(last) === "s" && (/^(b|d|g|l|ll|m|n|ng|r|v|w)$/.test(g(last - 1)) || (g(last - 1).length > 1 && VOWEL_TILE.test(g(last - 1)))) && w.length >= 4) {
    tiles[last].p = "/z/";
  } else if (last >= 1 && g(last) === "e" && tiles[last].p && tiles.slice(0, last).some(isVowelTile)) {
    tiles[last].p = ""; // silent final e: horse, house, sauce
  }
  return tiles;
}
/** False when a vowel may be open (long) or the split is ambiguous: ro-bot, ta-ble, mo-tion. */
function reliable(tiles: Tile[]): boolean {
  const lg = (i: number) => tiles[i]?.g.toLowerCase() ?? "";
  for (let i = 1; i < tiles.length - 1; i++) if (lg(i) === "y" && !isVowelTile(tiles[i - 1]) && !isVowelTile(tiles[i + 1])) return false; // cycle, gym
  for (let i = 0; i < tiles.length - 1; i++) if (SINGLE_V.test(lg(i)) && SINGLE_V.test(lg(i + 1))) return false; // trio, giant
  for (let i = 0; i < tiles.length - 1; i++) {
    if (!SINGLE_V.test(tiles[i].g.toLowerCase()) || !tiles[i].p || tiles[i].linkId) continue;
    const a = tiles[i + 1], b = tiles[i + 2];
    if (CV_CHUNK.test(a.g.toLowerCase())) return false;
    if (a && b && !isVowelTile(a) && !VOWEL_TILE.test(a.g.toLowerCase()) && (isVowelTile(b) || CV_CHUNK.test(b.g.toLowerCase())) && a.g.length === 1) return false;
  }
  return true;
}
/** Canonical ids, with a doubled consonant said once (hopped: h ŏ p t). */
function tileIds(tiles: Tile[]): string[] {
  const ids: string[] = [];
  tiles.forEach((t, i) => {
    if (!t.p) return;
    if (i > 0 && t.g.toLowerCase() === tiles[i - 1].g.toLowerCase() && t.p === tiles[i - 1].p && !isVowelTile(t)) return;
    ids.push(...phonemeIdsFor(t.p));
  });
  return ids;
}

const wordsSoFar: string[] = [];
const lettersTraced = new Set<string>();
const games: LessonGame[] = [];
const unmapped = new Set<string>();

for (const l of lessons) {
  const n = l.lessonNumber;
  const rnd = mulberry32(n * 7919);
  const taught = taughtUpTo(n);
  const opts = taughtOptions(lessons, n);
  const tier = l.avatarLevel;
  const here = soundMaps[n - 1];
  const phonemeFor = (g: string) => here[g]?.[0] ?? defaultSound(g);
  const segOpts = {
    taught,
    // each focus grapheme gets its own main sound (never the whole multi-sound lesson string)
    targetPhonemes: Object.fromEntries(l.targetGraphemes.map((g) => [g.replace(/^-|-$/g, ""), phonemeFor(normG(g))])),
    overrides: segOverrides,
  };
  const words = uniq(l.kidWords ?? l.decodableWords);
  for (const w of words) if (!isName(w) && !pictures[w.toLowerCase()]) unmapped.add(w.toLowerCase());
  const pic = (w: string) => !!pictures[w.toLowerCase()];
  const focused = (w: string) => hasFocus(w, l, taught);
  const taughtPrefixes = Object.keys(PREFIX_SOUNDS).filter((p) => taught.has(`${p}-`));
  const tilesOf = (w: string) => fixTiles(w, segmentWord(w, segOpts, taughtPrefixes));
  /** Canonical ids for sounds-only blending, only when the tile sounds can be trusted. */
  const idsOf = (w: string) => {
    const tiles = tilesOf(w);
    return reliable(tiles) ? tileIds(tiles) : undefined;
  };

  // Intro (2.1 LessonIntro): what is shown big, the sounds as canonical ids, a keyword and a kid line.
  const mainSounds = uniq(l.targetGraphemes.map((g) => phonemeFor(normG(g))));
  l.phonemeIds = mainSounds.flatMap(phonemeIdsFor);
  const showG = (g: string) => (VCE.includes(g) ? g.replace("_", "‿") : g.replace(/^_/, ""));
  const introKind: LessonIntro["kind"] = l.conceptKind === "rule" ? "rule"
    : l.conceptKind === "grapheme" || (l.conceptKind === "morphology" && l.targetGraphemes.length) ? "newSound" : "review";
  const plainKid = words.filter((w) => !isName(w));
  const keyWord = introKind === "newSound"
    ? (l.soundOnly ? l.exampleWords[0] : (plainKid.filter(focused).find(pic) ?? plainKid.find(focused) ?? null))
    : null;
  const affixLine = l.targetGraphemes.every((g) => g.endsWith("-")) ? "Here is a new word beginning!" : "Here is a new word ending!";
  l.intro = {
    kind: introKind,
    show: l.targetGraphemes.length ? l.targetGraphemes.map(showG).join(" ") : (plainKid[0] ?? ""),
    phonemeIds: introKind === "newSound" ? l.phonemeIds : [],
    keyword: keyWord ?? (introKind === "newSound" ? (PHONEME_INFO[mainSounds[0]]?.keyword || null) : null),
    kidLine: INTRO_LINES[String(n)] ?? (introKind === "newSound"
      ? (l.conceptKind === "morphology" ? affixLine : "Here is a new sound to learn!")
      : introKind === "rule" ? "Here is a reading trick. Let's try it!" : "Let's read words with sounds you know!"),
  };

  // Sound rounds: the lesson's focus graphemes. Affixes show without dashes ("ing"), _ce as "ce",
  // VCe keeps its split-digraph form (rendered "a‿e"). Review lessons use the first word's graphemes.
  const letters = lettersTaughtUpTo(n).filter((g) => !g.startsWith("_") && !g.includes("-"));
  const focus = l.targetGraphemes.map(normG);
  const soundTargets = focus.length ? focus : (words.length ? segment(words[0], segOpts).map((t) => t.g.toLowerCase()) : ["a"]);
  const taughtAffixes = AFFIX_POOL.filter((a) => lessons.some((x) => x.lessonNumber <= n && x.targetGraphemes.some((t) => isAffix(t) && normG(t) === a)));
  const distractorPool = (g: string) => {
    if (l.targetGraphemes.some((t) => isAffix(t) && normG(t) === g)) {
      const affixes = uniq([...focus, ...taughtAffixes]);
      return affixes.length >= 3 ? affixes : uniq([...affixes, ...letters]);
    }
    if (g.includes("_")) return uniq([...VCE.filter((v) => taught.has(v)), "a", "e", "i", "o", "u"]);
    if (g === "ce" || g === "ge") return uniq([...["ce", "ge"].filter((x) => opts.has(x)), ...letters]);
    return uniq([...letters, ...focus]);
  };
  const optionCount = letters.length <= 3 ? 1 : 2;
  // Sound rounds only where a grapheme is taught; review, rule, syllable and affix lessons blend instead.
  const soundless = l.conceptKind !== "grapheme";
  const soundRounds: SoundRound[] = soundless ? [] : [0, 1].map((k) => {
    const correct = soundTargets[k % soundTargets.length];
    const phoneme = phonemeFor(correct);
    const pool = distractorPool(correct).filter((d) => d !== correct && opts.has(d) && !SOUNDS.canSay(d, phoneme, n));
    let distractors = pickDistractors(correct, pool, optionCount, rnd);
    if (!distractors.length) {
      distractors = [correct === "a" ? "m" : "a"].filter((d) => !SOUNDS.canSay(d, phoneme, n));
      if (k === 0) warn(`Lesson ${n}: sound round "${correct}" has no taught distractor; previewing ${distractors.join(", ")}`);
    }
    return { correct, distractors, phoneme, alsoCorrect: [] };
  });

  // Blend rounds (amendment C: 2 options allowed when the pool is thin). Targets carry the focus grapheme.
  const plain = words.filter((w) => !isName(w));
  const byPic = (a: string, b: string) => Number(pic(b)) - Number(pic(a));
  const withFocus = plain.filter(focused).sort(byPic);
  const blendCandidates = withFocus.length ? withFocus : [...plain.sort(byPic), ...words.filter(isName)];
  if (focus.length && !withFocus.length && !l.soundOnly) warn(`Lesson ${n}: no decodable word contains the focus grapheme`);
  const pool = uniq([...wordsSoFar, ...words].filter((w) => !isName(w)).map((w) => w.toLowerCase()));
  const blendRounds: BlendRound[] = [];
  for (const target of blendCandidates.slice(0, 2)) {
    const t = target.toLowerCase();
    const minimal = pool.filter((w) => w !== t && diffCount(w, t) === 1);
    const similar = pool.filter((w) => w !== t && Math.abs(w.length - t.length) <= 1 && !minimal.includes(w));
    const distractors = uniq([...shuffle(minimal, rnd), ...shuffle(similar, rnd), ...shuffle(pool.filter((w) => w !== t), rnd)]).slice(0, 2);
    if (distractors.length) {
      const opts3 = [t, ...distractors];
      const pictured = opts3.every(pic) && new Set(opts3.map((w) => pictures[w])).size === opts3.length;
      blendRounds.push({ target, distractors, phonemes: idsOf(target), pictured });
    }
  }
  const blendCap = soundless ? Math.min(2, LEN.blendRounds + LEN.soundRounds) : LEN.blendRounds;
  if (!l.soundOnly && blendRounds.length < Math.min(blendCap, 1)) warn(`Lesson ${n}: no blend round`);

  // Read It: see a word, sound it out, then show understanding. Picture mode needs 3 pictured taught words.
  const readRounds: ReadRound[] = [];
  if (!l.soundOnly) {
    const blendTargets = new Set(blendRounds.slice(0, blendCap).map((r) => r.target.toLowerCase()));
    const readable = (withFocus.length ? withFocus : plain).map((w) => w.toLowerCase()).filter((w) => reliable(tilesOf(w)));
    const picks = [...readable.filter((w) => !blendTargets.has(w)), ...readable.filter((w) => blendTargets.has(w))];
    const pictured = pool.filter(pic);
    for (const word of picks.slice(0, LEN.readRounds)) {
      const tiles = tilesOf(word);
      const others = shuffle(pictured.filter((w) => w !== word && pictures[w] !== pictures[word]), rnd)
        .filter((w, i, a) => a.findIndex((x) => pictures[x] === pictures[w]) === i).slice(0, 2);
      if (pic(word) && others.length === 2) {
        readRounds.push({ word, tiles, mode: "picture", choices: shuffle([word, ...others], rnd) });
        continue;
      }
      const foil = shuffle(pool.filter((w) => w !== word && diffCount(w, word) === 1), rnd)[0]
        ?? shuffle(pool.filter((w) => w !== word && Math.abs(w.length - word.length) <= 1), rnd)[0];
      if (foil) readRounds.push({ word, tiles, mode: "listen", choices: shuffle([word, foil], rnd) });
    }
  }

  // Trace only when the lesson introduces a new single letter a to z ("qu" introduces q).
  const newLetter = l.targetGraphemes.map((g) => (g === "qu" ? "q" : g)).find((g) => /^[a-z]$/.test(g) && !lettersTraced.has(g));
  const traceLetters = newLetter ? [newLetter] : [];
  if (newLetter) lettersTraced.add(newLetter);

  // Build words: focus words first. Extra tiles are taught and never say a sound already in the word.
  const buildCandidates = plain.filter((w) => {
    const len = segment(w, segOpts).length;
    return tier <= 2 ? len >= 2 && len <= 3 : len >= 2;
  }).sort((a, b) => Number(focused(b)) - Number(focused(a)));
  const buildWords: BuildWord[] = (buildCandidates.length ? buildCandidates : words).slice(0, Math.min(2, words.length)).map((word) => {
    const tiles = tilesOf(word);
    const gs = tiles.map((t) => t.g.toLowerCase());
    const clash = (g: string) => gs.includes(g) || tiles.some((t) => t.p && SOUNDS.canSay(g, t.p, n));
    const usable = letters.filter((g) => !clash(g));
    // Pool = every tile of the word (repeats kept, so "dad" has two d's) plus distractors.
    const extra = uniq([
      ...gs.flatMap((g) => pickDistractors(g, usable, 1, rnd)),
      ...shuffle(usable, rnd),
    ]).slice(0, tier <= 1 ? 1 : 2);
    return { word, tiles, tilePool: shuffle([...gs, ...extra], rnd) };
  });

  // Bubbles
  let game3: LessonGame["game3Bubbles"];
  if (l.soundOnly) {
    game3 = { kind: "pictureTap", prompt: l.phoneme, matches: l.exampleWords, nonMatches: ["sun", "dog"] };
  } else {
    const tokens = l.practiceSentence.split(/\s+/).filter(Boolean);
    const dCount = tier <= 2 ? 0 : tier <= 6 ? 1 : 2;
    const inSentence = new Set(tokens.map(clean));
    const distractorTokens = shuffle(pool.filter((w) => !inSentence.has(w)), rnd).slice(0, dCount);
    const hw = new Set(heartWords.filter((h) => h.lessonIntroduced <= n).map((h) => h.word.toLowerCase()));
    game3 = { kind: "sentence", sentence: l.practiceSentence, tokens, distractorTokens, heartWordsPresent: uniq(tokens.filter((t) => hw.has(clean(t)))) };
  }

  games.push({
    lessonNumber: n, lessonId: l.id, avatarLevel: tier, unitName: l.unitName, targetGraphemes: l.targetGraphemes,
    targetPhoneme: l.phoneme, activityType: l.activityType, heartWords: l.heartWords,
    game1Audio: {
      soundRounds: soundRounds.filter((r, i) => soundRounds.findIndex((x) => x.correct === r.correct) === i).slice(0, LEN.soundRounds),
      blendRounds: blendRounds.slice(0, blendCap),
      readRounds,
    },
    game2TraceBuild: { traceLetters: traceLetters.slice(0, LEN.traceLetters), buildWords: buildWords.slice(0, LEN.buildWords) },
    game3Bubbles: game3,
  });
  wordsSoFar.push(...words);
}

// Generator-level guarantee: refuse to write data that breaks a content rule.
const problems = checkCurriculum({
  lessons, games, heartWords, pictures, denylist: DENY, sounds: SOUNDS, synonyms: SYNONYMS, heartCap: LEN.heartWords,
  sentenceAllow: Object.fromEntries(Object.entries(SENTENCE_OV).filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [Number(k), v.allow ?? []])),
  kidExclude: Object.keys(KID_EXCLUDE),
});
if (problems.length) { console.error(problems.join("\n")); throw new Error(`${problems.length} curriculum rule failure(s)`); }

// ---------- write ----------
fs.mkdirSync(OUT, { recursive: true });
const write = (f: string, d: unknown) => fs.writeFileSync(path.join(OUT, f), JSON.stringify(d, null, 1) + "\n");
write("lessons.json", lessons);
write("avatars.json", avatars);
write("heartWords.json", heartWords);
write("lessonGames.json", games);
write("pictures.json", pictures);
if (unmapped.size) warn(`Unmapped picture words (${unmapped.size}): ${[...unmapped].sort().join(", ")}`);
fs.writeFileSync(path.join(OUT, "build-report.md"), `# Curriculum build report\n\nGenerated by scripts/build-curriculum.ts.\n\n${report.join("\n")}\n`);
console.log(`lessons ${lessons.length}, avatars ${avatars.length}, heart words ${heartWords.length}, warnings ${report.length}`);
