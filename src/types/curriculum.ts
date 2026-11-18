// Base interfaces from the APP_SYSTEM_SCHEMA sheet, extended per docs/BUILD_PROMPT.md Section 5.

export type GradeBand = "K" | "K–1" | "1" | "1–2" | "2";

export type ActivityType =
  | "Sound Pop" | "Letter Tracing" | "Blending Slider" | "Tap & Spell"
  | "Blend Builder" | "Word Chains" | "Digraph Detective" | "Heart Word Flash"
  | "Magic E Wand" | "Syllable Slicer" | "Bossy R Barnyard" | "Word Ladder"
  | "Team Vowel Glider" | "Decodable Reader" | "Review Boss Battle"
  | "Prefix/Suffix Forge" | "Fluency Trial";

export type ConceptKind = "grapheme" | "review" | "syllables" | "morphology" | "rule";

export interface UFLILesson {
  id: string;
  lessonNumber: number;
  gradeBand: GradeBand;
  unitName: string;
  avatarLevel: number;
  avatarTitle: string;
  concept: string;
  phoneme: string;
  decodableWords: string[];
  heartWords: string[];
  practiceSentence: string;
  activityType: ActivityType;
  subLessons: string[];
  // derived
  targetGraphemes: string[];
  conceptKind: ConceptKind;
  soundOnly: boolean;
  exampleWords: string[];
  /** Canonical phoneme ids of each focus grapheme's main sound, in order (src/lib/curriculum/phonemes.ts). */
  phonemeIds?: string[];
  /** decodableWords minus denied and non-kid words; names stay capitalized. */
  kidWords?: string[];
  intro?: LessonIntro;
}

export interface LessonIntro {
  kind: "newSound" | "review" | "rule";
  show: string; // printed big ("sh", "a‿e", "-ing"); never "_"
  phonemeIds: string[]; // canonical ids, spoken as clips
  keyword: string | null; // spoken AFTER the sound, never inside it
  kidLine: string; // copy rules; required for review/rule lessons
}

export interface AvatarTier {
  level: number;
  name: string;
  character: string;
  startingLesson: number;
  endingLesson: number;
  lessonCount: number;
  requiredXP: number;
  badgeName: string;
  themeColor: string;
  themeColorOriginal: string;
  literacyStage: string;
  unlockedMechanics: string[];
  habitat: string;
}

export interface HeartWord {
  wordId: string;
  word: string;
  lessonIntroduced: number;
  regularPhonemes: string;
  /** Kid-safe notation of the tricky part, main grapheme first ("e → /ŭ/"). Teacher notes live in teacherNote. */
  irregularPhoneme: string;
  irregularGraphemes: string[];
  heartStartIndex: number;
  becomesDecodableAt: number | "Never";
  /** Teacher-facing. May hold notation and planning notes ("decodable after L89"). */
  visualCue: string;
  practiceSentence: string;
  avatarLevel: number;
  // derived: 0-based [start, end) spans for every irregular grapheme, primary first
  heartSpans: [number, number][];
  /** Kid-facing tip, plain words (no slashes or arrows): "In the, the e says uh." */
  kidTip: string;
  /** Teacher-only: the sheet's full note plus any scheduling note. Never shown or spoken to kids. */
  teacherNote: string;
}

export interface Tile {
  g: string; // grapheme as written
  p: string; // phoneme for hints, e.g. "/sh/"
  linkId?: number; // VCe split digraph link
}

/** `alsoCorrect`: other options that also say `phoneme`. The generator never offers same-sound
 * distractors, so it is empty today; consumers must still accept anything listed here. */
export interface SoundRound { correct: string; distractors: string[]; phoneme: string; alsoCorrect: string[] }
/** phonemes: canonical ids of the target's sounds, for "sounds only" blending. pictured: every option has its own distinct picture. */
export interface BlendRound { target: string; distractors: string[]; phonemes?: string[]; pictured?: boolean }
/** See a word, sound it out, show you understood. */
export interface ReadRound {
  word: string; tiles: Tile[];
  mode: "picture" | "listen"; // picture: pick among `choices`; listen: which of 2 spoken words matches
  choices: string[]; // includes word; picture: 3 taught pictured words; listen: [word, minimal-pair foil]
}
export interface BuildWord { word: string; tiles: Tile[]; tilePool: string[] }
export interface PictureTapRound { prompt: string; matches: string[]; nonMatches: string[] }

export interface LessonGame {
  lessonNumber: number;
  lessonId: string;
  avatarLevel: number;
  unitName: string;
  targetGraphemes: string[];
  targetPhoneme: string;
  activityType: ActivityType;
  heartWords: string[];
  game1Audio: { soundRounds: SoundRound[]; blendRounds: BlendRound[]; readRounds?: ReadRound[] };
  game2TraceBuild: { traceLetters: string[]; buildWords: BuildWord[] };
  game3Bubbles:
    | { kind: "sentence"; sentence: string; tokens: string[]; distractorTokens: string[]; heartWordsPresent: string[] }
    | ({ kind: "pictureTap" } & PictureTapRound);
}
