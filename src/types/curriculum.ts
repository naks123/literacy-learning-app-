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
  irregularPhoneme: string;
  irregularGraphemes: string[];
  heartStartIndex: number;
  becomesDecodableAt: number | "Never";
  visualCue: string;
  practiceSentence: string;
  avatarLevel: number;
  // derived: 0-based [start, end) spans for every irregular grapheme, primary first
  heartSpans: [number, number][];
}

export interface Tile {
  g: string; // grapheme as written
  p: string; // phoneme for hints, e.g. "/sh/"
  linkId?: number; // VCe split digraph link
}

export interface SoundRound { correct: string; distractors: string[]; phoneme: string }
export interface BlendRound { target: string; distractors: string[] }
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
  game1Audio: { soundRounds: SoundRound[]; blendRounds: BlendRound[] };
  game2TraceBuild: { traceLetters: string[]; buildWords: BuildWord[] };
  game3Bubbles:
    | { kind: "sentence"; sentence: string; tokens: string[]; distractorTokens: string[]; heartWordsPresent: string[] }
    | ({ kind: "pictureTap" } & PictureTapRound);
}
