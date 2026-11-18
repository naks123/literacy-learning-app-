// Everything Pip says during the placement adventure. Read aloud by TTS: short, plain, for the ear.
//
// Copy rules (CLAUDE.md): no em-dashes; never "wrong", "no", "bad", "fail" or "incorrect"; no digits,
// scores or levels. Placement adds one more rule: lines never signal right or wrong. After every tap
// the child hears the same kind of neutral "Okay! Next one." whatever they picked.

import { PROMPT_FALLBACK_MS, type PlacementItem } from "../progression/placement";

export type PlacementLineKind =
  | "start"          // warm-up: tap the big star
  | "howTo"          // after the star: how the game works and how to hear it again
  | "soundPrompt"    // vars: sound
  | "blendIntro"     // picture station, before the separate sounds
  | "blendAsk"       // picture station, after the sounds; never says the word
  | "wordPrompt"     // vars: word
  | "next"           // after any tap, neutral
  | "done";          // placement finished; points at the play button

export const PLACEMENT_LINES: Record<PlacementLineKind, readonly string[]> = {
  start: [
    "Let's go on a reading adventure! First, tap the big star.",
    "Adventure time! First, tap the big star.",
    "Let's explore the zoo together! First, tap the big star.",
  ],
  howTo: [
    "I will say something. Tap the one you hear. Tap me to hear it again.",
    "Listen to me, then tap the one you hear. Tap me any time to hear it again.",
    "I say it, you tap it. Tap me if you want to hear it again.",
  ],
  soundPrompt: [
    "Tap the letter that says {sound}.",
    "Which letter says {sound}? Tap it.",
    "Find the letter that says {sound}.",
  ],
  blendIntro: [
    "Listen to the sounds.",
    "Put these sounds together.",
    "Listen and push the sounds together.",
  ],
  blendAsk: [
    "Which picture is it?",
    "Tap the picture it makes.",
    "What is it? Tap the picture.",
  ],
  wordPrompt: [
    "Tap the word {word}.",
    "Find the word {word}.",
    "Which one says {word}? Tap the word.",
  ],
  next: [
    "Okay! Next one.",
    "Thank you! Here is the next one.",
    "Here comes another one.",
    "Okay! Let's do this one.",
    "Thanks! On to the next one.",
  ],
  done: [
    "Thank you for playing! I found the perfect spot for you. Tap the green play button.",
    "That was fun! I know just the right spot for you. Tap the green play button.",
    "Hooray, all done! I found a great spot for you. Tap the green play button.",
  ],
};

/** The {vars} each kind may use. Tests check every line against this. */
export const PLACEMENT_VARS: Record<PlacementLineKind, readonly string[]> = {
  start: [], howTo: [], soundPrompt: ["sound"], blendIntro: [], blendAsk: [], wordPrompt: ["word"], next: [], done: [],
};

const last: Partial<Record<PlacementLineKind, number>> = {};

/** A line of the given kind, never the same one twice in a row, with {vars} filled in. */
export function placementLine(kind: PlacementLineKind, vars: Record<string, string> = {}): string {
  const pool = PLACEMENT_LINES[kind];
  let i = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && i === last[kind]) i = (i + 1) % pool.length;
  last[kind] = i;
  return pool[i].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}

/** One spoken piece, shaped like the audio queue's items. */
export interface Spoken { text: string; pauseMs?: number }
export interface Prompt {
  /** What Pip's bubble shows. */
  shown: string;
  /** What Pip says, in order. */
  spoken: Spoken[];
  /** Index into `spoken` of the piece whose start opens taps (the child has heard what to look for). */
  readyAt: number;
  /**
   * When the engine cannot report that `readyAt` started, taps open this long after asking.
   * The blending prompt waits for its sounds too, so a fast tap cannot skip them.
   */
  fallbackMs: number;
}

/** Gap between separate sounds at the blending station. */
export const BLEND_GAP_MS = 550;
/** A rough length for one spoken sound, for the blending fallback. */
const SOUND_MS = 450;

/**
 * The spoken prompt for one item. `sound` turns a phoneme id into a sound-only stand-in.
 * For a picture (blending) item Pip says only the separate sounds, never the whole word.
 * TODO(WS3): speak the sounds with `soundsOnly(phonemeIds)` / `phonemeItem` once the clip engine lands.
 */
export function buildPrompt(item: PlacementItem, sound: (phoneme: string) => string): Prompt {
  if (item.kind === "sound") {
    const line = placementLine("soundPrompt", { sound: sound(item.phoneme) });
    return { shown: line, spoken: [{ text: line }], readyAt: 0, fallbackMs: PROMPT_FALLBACK_MS };
  }
  if (item.kind === "word") {
    const line = placementLine("wordPrompt", { word: item.answer });
    return { shown: line, spoken: [{ text: line }], readyAt: 0, fallbackMs: PROMPT_FALLBACK_MS };
  }
  const intro = placementLine("blendIntro");
  const ask = placementLine("blendAsk");
  const sounds = item.phonemes.map((p) => ({ text: sound(p), pauseMs: BLEND_GAP_MS }));
  return {
    shown: `${intro} ${ask}`,
    spoken: [{ text: intro, pauseMs: 400 }, ...sounds, { text: ask }],
    readyAt: sounds.length + 1,
    fallbackMs: PROMPT_FALLBACK_MS + sounds.length * (SOUND_MS + BLEND_GAP_MS),
  };
}
