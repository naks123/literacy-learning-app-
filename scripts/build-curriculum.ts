/* Reads data/Early Literacy App Lesson Plan.xlsx and writes typed JSON into src/data/.
 * Run: npm run data:build. See docs/BUILD_PROMPT.md Section 5 and amendments B and C. */
import * as fs from "node:fs";
import * as path from "node:path";
import * as XLSX from "xlsx";
import { z } from "zod";
import type {
  ActivityType, AvatarTier, BlendRound, BuildWord, ConceptKind, GradeBand, HeartWord, LessonGame, SoundRound, UFLILesson,
} from "../src/types/curriculum";
import { MULTI_GRAPHEMES, VCE, segment } from "../src/lib/curriculum/segment";
import { DEFAULT_PHONEMES } from "../src/lib/curriculum/phonemes";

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
  const lesson: UFLILesson = {
    id: str(r["Lesson_ID"]), lessonNumber: n, gradeBand: grade, unitName: str(r["Unit_Name"]),
    avatarLevel: Number(r["Avatar_Level"]), avatarTitle: str(r["Avatar_Title"]), concept, phoneme: str(r["Target_Phoneme"]),
    decodableWords: soundOnly ? [] : list(r["Decodable_Words_List"], ","),
    heartWords: list(r["Heart_Words"], ","),
    practiceSentence: str(r["Decodable_Practice_Sentence"]),
    activityType: act, subLessons: list(r["Sub_Lessons"], "|"),
    targetGraphemes: targets, conceptKind: kind, soundOnly,
    exampleWords: soundOnly ? ["apple", "ant", "ax"] : [],
  };
  LessonSchema.parse(lesson);
  if (!targets.length) warn(`Lesson ${n} "${concept}": descriptive concept → ${kind}`);
  return lesson;
}).sort((a, b) => a.lessonNumber - b.lessonNumber);

// ---------- heart words ----------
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
  return {
    wordId: id, word, lessonIntroduced: Number(r["Lesson_Introduced"]),
    regularPhonemes: str(r["Regular_Phonemes"]), irregularPhoneme: str(r["Irregular_Heart_Phoneme"]),
    irregularGraphemes: graphemes, heartStartIndex: start,
    becomesDecodableAt: bda === "Never" ? "Never" : Number(bda),
    visualCue: str(r["Visual_Cue_Prompt"]), practiceSentence: str(r["Practice_Sentence"]),
    avatarLevel: Number(r["Avatar_Level"]), heartSpans: spans,
  };
});

// ---------- pictures ----------
const pictures: Record<string, string> = Object.fromEntries(
  Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, "data/overrides/pictures.json"), "utf8")) as Record<string, string>)
    .map(([k, v]) => [k.trim().toLowerCase(), v]),
);
const segOverrides = readJson<Record<string, { g: string; p: string }[]>>("data/overrides/segmentation.json", {});
function readJson<T>(rel: string, fallback: T): T {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as T) : fallback;
}

// ---------- game generation ----------
const CONFUSABLE = [
  ["b", "d", "p"], ["m", "n"], ["f", "v", "th"], ["s", "z", "sh"], ["ch", "sh", "th"], ["a", "e", "i", "o", "u"],
  ["a_e", "ai", "ay"], ["ee", "ea", "ey"], ["oa", "ow", "oe"], ["ie", "igh", "y"], ["ar", "or", "er"],
  ["ir", "ur", "er"], ["oi", "oy"], ["ou", "ow"], ["t", "d"], ["c", "k", "ck"], ["g", "j"],
];
const isName = (w: string) => /^[A-Z]/.test(w);
const clean = (w: string) => w.toLowerCase().replace(/[^a-z']/g, "");

function taughtUpTo(n: number): Set<string> {
  const s = new Set<string>();
  for (const l of lessons) {
    if (l.lessonNumber > n) break;
    for (const t of l.targetGraphemes) {
      s.add(t);
      if (t === "-all") s.add("ll");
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

const wordsSoFar: string[] = [];
const games: LessonGame[] = [];
const unmapped = new Set<string>();

for (const l of lessons) {
  const n = l.lessonNumber;
  const rnd = mulberry32(n * 7919);
  const taught = taughtUpTo(n);
  const tier = l.avatarLevel;
  const segOpts = {
    taught,
    targetPhonemes: Object.fromEntries(l.targetGraphemes.map((g) => [g.replace(/^-|-$/g, ""), l.phoneme])),
    overrides: segOverrides,
  };
  const words = uniq(l.decodableWords);
  for (const w of words) if (!isName(w) && !pictures[w.toLowerCase()]) unmapped.add(w.toLowerCase());
  const pic = (w: string) => !!pictures[w.toLowerCase()];

  // Sound rounds: the lesson's focus graphemes. Affixes show without dashes ("ing"), _ce as "ce",
  // VCe keeps its split-digraph form (rendered "a‿e"). Review lessons use the first word's graphemes.
  const letters = lettersTaughtUpTo(n).filter((g) => !g.startsWith("_") && !g.includes("-"));
  const norm = (g: string) => g.replace(/^-|-$/g, "").replace(/^_/, "");
  const focus = l.targetGraphemes.map(norm);
  const soundTargets = focus.length ? focus : (words.length ? segment(words[0], segOpts).map((t) => t.g.toLowerCase()) : ["a"]);
  const lessonPhonemes = l.phoneme.replace(/\s*\([^)]*\)/g, "").match(/\/[^/]+\//g) ?? [];
  const phonemeFor = (g: string) => {
    const i = focus.indexOf(g);
    if (i >= 0) return lessonPhonemes.length === focus.length ? lessonPhonemes[i] : lessonPhonemes[0] ?? DEFAULT_PHONEMES[g] ?? `/${g}/`;
    return DEFAULT_PHONEMES[g] ?? `/${g}/`;
  };
  const AFFIX_POOL = ["s", "es", "ed", "ing", "er", "est", "ful", "less", "ly", "un", "re"];
  const distractorPool = (g: string) => {
    if (l.targetGraphemes.some((t) => t.includes("-") && norm(t) === g)) return uniq([...focus, ...AFFIX_POOL]);
    if (g.includes("_")) return uniq([...VCE.filter((v) => taught.has(v)), "a", "e", "i", "o", "u"]);
    if (g === "ce" || g === "ge") return ["ce", "ge", "se", "ke"];
    return uniq([...letters, ...focus]);
  };
  const optionCount = letters.length <= 3 ? 1 : 2;
  const soundRounds: SoundRound[] = [0, 1].map((k) => {
    const correct = soundTargets[k % soundTargets.length];
    let distractors = pickDistractors(correct, distractorPool(correct), optionCount, rnd);
    if (!distractors.length) distractors = [correct === "a" ? "m" : "a"];
    return { correct, distractors, phoneme: phonemeFor(correct) };
  });

  // Blend rounds (amendment C: 2 options allowed when the pool is thin)
  const blendCandidates = [...words.filter((w) => !isName(w)).sort((a, b) => Number(pic(b)) - Number(pic(a))), ...words.filter(isName)];
  const pool = uniq([...wordsSoFar, ...words].filter((w) => !isName(w)).map((w) => w.toLowerCase()));
  const blendRounds: BlendRound[] = [];
  for (const target of blendCandidates.slice(0, 2)) {
    const t = target.toLowerCase();
    const minimal = pool.filter((w) => w !== t && diffCount(w, t) === 1);
    const similar = pool.filter((w) => w !== t && Math.abs(w.length - t.length) <= 1 && !minimal.includes(w));
    const distractors = uniq([...shuffle(minimal, rnd), ...shuffle(similar, rnd), ...shuffle(pool.filter((w) => w !== t), rnd)]).slice(0, 2);
    if (distractors.length) blendRounds.push({ target, distractors });
  }
  if (!l.soundOnly && blendRounds.length < LEN.blendRounds) warn(`Lesson ${n}: only ${blendRounds.length} blend round(s)`);

  // Trace letters
  let traceSource = l.targetGraphemes.find((g) => !g.includes("-")) ?? "";
  if (VCE.includes(traceSource)) traceSource = traceSource[0] + "e";
  if (traceSource.startsWith("_")) traceSource = traceSource.slice(1).replace("e", "") + "e";
  if (!traceSource) traceSource = (words[0] ? segment(words[0], segOpts)[0].g : l.concept[0]).toLowerCase();
  const traceLetters = traceSource.replace(/[^a-z]/gi, "").toLowerCase().split("").slice(0, 3);

  // Build words
  const buildCandidates = words.filter((w) => !isName(w)).filter((w) => {
    const len = segment(w, segOpts).length;
    return tier <= 2 ? len >= 2 && len <= 3 : len >= 2;
  });
  const buildWords: BuildWord[] = (buildCandidates.length ? buildCandidates : words).slice(0, Math.min(2, words.length)).map((word) => {
    const tiles = segment(word, segOpts);
    const gs = tiles.map((t) => t.g.toLowerCase());
    // Pool = every tile of the word (repeats kept, so "dad" has two d's) plus 2 distractors.
    const extra = uniq([
      ...gs.flatMap((g) => pickDistractors(g, letters, 1, rnd)),
      ...shuffle(letters, rnd),
    ]).filter((g) => !gs.includes(g)).slice(0, tier <= 1 ? 1 : 2);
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
      blendRounds: blendRounds.slice(0, LEN.blendRounds),
    },
    game2TraceBuild: { traceLetters: traceLetters.slice(0, LEN.traceLetters), buildWords: buildWords.slice(0, LEN.buildWords) },
    game3Bubbles: game3,
  });
  wordsSoFar.push(...words);
}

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
