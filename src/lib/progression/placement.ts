// Placement Adventure stations (BUILD_PROMPT_AMENDMENTS.md section D, plan WS4).
// Each station tests only what is taught inside its own lesson range; the first station that is
// not passed places the child at its "Places at" lesson.
//
// Honesty rules (A-P0-3):
// - Every item has 4 options. A station has 5 items and needs 4 of 5 to pass, ending early as soon
//   as the result is certain (4 right, or 2 misses). Guessing passes a station 1.56% of the time.
//   This deviates from the plan's "3 of 3" on review: a 90%-accurate reader passes a 3-of-3
//   station only 72.9% of the time (4.2% across all ten), so fluent readers were under-placed.
//   Under 4 of 5 that reader passes 91.9% of stations.
// - Only station 3 shows pictures, and it tests oral blending: Pip says the separate sounds and
//   the child taps the picture. Pip never says the whole word. Every other station is text only.
// - At least two of each word's three foils share its first and last letters, so the word cannot be
//   picked out from those letters alone.
// - Lessons placed past are recorded as "skipped", never "completed".

import { xpAtLessonStart } from "./xp";

export type PlacementItem =
  | { kind: "sound"; answer: string; phoneme: string; options: string[] }                   // hear a sound, tap the letter
  | { kind: "picture"; answer: string; phonemes: string[]; options: string[] }              // hear the sounds, tap the picture
  | { kind: "word"; answer: string; options: string[] };                                    // hear a word, tap the printed word
export interface Station { placesAt: number; items: PlacementItem[] }

export const ITEMS_PER_STATION = 5;
export const PASS_AT = 4;
export const OPTIONS_PER_ITEM = 4;
/** Misses that make a pass impossible. */
const FAIL_AT = ITEMS_PER_STATION - PASS_AT + 1;

const snd = (answer: string, phoneme: string, options: string[]): PlacementItem => ({ kind: "sound", answer, phoneme, options });
const pic = (answer: string, phonemes: string[], options: string[]): PlacementItem => ({ kind: "picture", answer, phonemes, options });
const wd = (answer: string, options: string[]): PlacementItem => ({ kind: "word", answer, options });

/**
 * The only pictures placement shows: one object each, unambiguous for a 4-year-old, Emoji 13 or
 * older, no two alike. WS2's art replaces these when `hasArt` is true for every option.
 */
export const PLACEMENT_PICTURES: Readonly<Record<string, string>> = {
  cat: "🐱", hat: "🎩", bat: "🦇", rat: "🐀",
  man: "👨", map: "🗺️", can: "🥫", cap: "🧢",
  pig: "🐷", fish: "🐟",
};

/**
 * The picture placement shows for `word`, or null when it has none. The screen renders only
 * this, so a word without a picture can never appear as a blank card.
 * TODO(WS2): render <WordPicture word /> when `hasArt(word)` is true, this glyph otherwise.
 */
export function placementPicture(word: string): string | null {
  return Object.prototype.hasOwnProperty.call(PLACEMENT_PICTURES, word) ? PLACEMENT_PICTURES[word] : null;
}

export const STATIONS: Station[] = [
  // 1. Sounds a, m, s, t (L1 to 4)
  { placesAt: 1, items: [
    snd("m", "/m/", ["m", "s", "t", "a"]), snd("s", "/s/", ["a", "s", "m", "t"]), snd("a", "/ă/", ["t", "m", "a", "s"]),
    snd("t", "/t/", ["s", "a", "m", "t"]), snd("s", "/s/", ["m", "t", "s", "a"]),
  ] },
  // 2. Sounds p, f, i, n (L6 to 9)
  { placesAt: 5, items: [
    snd("p", "/p/", ["p", "f", "t", "m"]), snd("f", "/f/", ["t", "s", "f", "p"]), snd("i", "/ĭ/", ["a", "i", "n", "p"]),
    snd("n", "/n/", ["m", "f", "n", "s"]), snd("i", "/ĭ/", ["i", "a", "t", "f"]),
  ] },
  // 3. Blending CVC with a and i (L5 to 11): Pip says the sounds, the child taps the picture.
  //    Rhyming foils, so the child has to blend every sound, not just hear the end.
  { placesAt: 10, items: [
    pic("cat", ["/k/", "/ă/", "/t/"], ["hat", "cat", "rat", "bat"]),
    pic("map", ["/m/", "/ă/", "/p/"], ["man", "can", "map", "cap"]),
    pic("pig", ["/p/", "/ĭ/", "/g/"], ["fish", "pig", "map", "hat"]),
    pic("fish", ["/f/", "/ĭ/", "/sh/"], ["pig", "fish", "rat", "man"]),
    pic("can", ["/k/", "/ă/", "/n/"], ["cap", "man", "can", "map"]),
  ] },
  // 4. Sounds o, d, c, u, g, b (L12 to 17)
  { placesAt: 12, items: [
    snd("o", "/ŏ/", ["a", "o", "i", "u"]), snd("d", "/d/", ["b", "d", "p", "g"]), snd("c", "/k/", ["g", "d", "c", "o"]),
    snd("u", "/ŭ/", ["u", "o", "a", "i"]), snd("g", "/g/", ["d", "b", "c", "g"]),
  ] },
  // 5. e, short-vowel CVC and plural -s (L18 to 21). Text only.
  { placesAt: 18, items: [
    wd("bed", ["bad", "bed", "bid", "bud"]), wd("cups", ["caps", "cubs", "cups", "cuts"]), wd("hens", ["hens", "hams", "hugs", "hits"]),
    wd("big", ["bag", "bug", "beg", "big"]), wd("pot", ["pet", "pot", "pit", "pat"]),
  ] },
  // 6. Late consonants and blends (L22 to 41)
  { placesAt: 22, items: [
    wd("frog", ["flag", "fog", "frog", "fig"]), wd("clap", ["clip", "clap", "cap", "crop"]), wd("stop", ["step", "slip", "stomp", "stop"]),
    wd("nest", ["nest", "net", "next", "nut"]), wd("spin", ["span", "skin", "spin", "spun"]),
  ] },
  // 7. Digraphs ck, sh, ch, th (L42 to 53)
  { placesAt: 42, items: [
    wd("ship", ["shop", "sip", "ship", "snip"]), wd("chick", ["check", "chick", "click", "crack"]), wd("thin", ["then", "tin", "than", "thin"]),
    wd("shell", ["shell", "shall", "still", "spell"]), wd("duck", ["deck", "dock", "duck", "dusk"]),
  ] },
  // 8. Silent e (L54 to 68)
  { placesAt: 54, items: [
    wd("cape", ["cap", "cape", "cake", "cope"]), wd("bike", ["bake", "bike", "bite", "bit"]), wd("bone", ["bone", "bake", "bite", "bun"]),
    wd("tube", ["tub", "tune", "tube", "tile"]), wd("hide", ["hike", "hid", "hope", "hide"]),
  ] },
  // 9. Ending patterns and bossy R (L69 to 83)
  { placesAt: 69, items: [
    wd("catch", ["cash", "catch", "clutch", "cat"]), wd("car", ["cur", "char", "cat", "car"]), wd("bird", ["bird", "bard", "bud", "bid"]),
    wd("barn", ["born", "barn", "burn", "bin"]), wd("shark", ["stork", "smirk", "shark", "snack"]),
  ] },
  // 10. Vowel teams (L84 to 97)
  { placesAt: 84, items: [
    wd("rain", ["ran", "run", "rain", "ruin"]), wd("boat", ["boat", "bat", "boot", "beat"]), wd("tree", ["tie", "tree", "toe", "three"]),
    wd("seed", ["sad", "sled", "seed", "sand"]), wd("coin", ["can", "corn", "clean", "coin"]),
  ] },
];

/** Index of the only station that shows pictures. */
export const PICTURE_STATION = 2;
/** Every word that needs a picture in placement (hand this list to WS2's art coverage). */
export const PICTURE_WORDS: string[] = [...new Set(STATIONS[PICTURE_STATION].items.flatMap((i) => i.options))];

export const ALL_PASSED_LESSON = 98;

/** Given per-station pass results so far, the lesson to place at, or null if testing continues. */
export function placementFrom(results: boolean[]): number | null {
  const firstFail = results.indexOf(false);
  if (firstFail >= 0) return STATIONS[firstFail].placesAt;
  return results.length >= STATIONS.length ? ALL_PASSED_LESSON : null;
}

/** Station outcome so far: "pass" once 4 are right, "fail" once 2 are missed, otherwise still going. */
export function stationOutcome(answers: boolean[]): "pass" | "fail" | null {
  const right = answers.filter(Boolean).length;
  if (right >= PASS_AT) return "pass";
  if (answers.length - right >= FAIL_AT) return "fail";
  return null;
}

/** Whether a finished station passed (4 of 5). */
export const stationPassed = (answers: boolean[]) => stationOutcome(answers) === "pass";

// ---------- the run, as a pure state machine (the screen just renders it) ----------

export interface PlacementState {
  station: number;      // index into STATIONS
  item: number;         // index into the station's items
  answers: boolean[];   // this station so far
  results: boolean[];   // one pass/fail per finished station
  placed: number | null;
}

export const PLACEMENT_START: PlacementState = { station: 0, item: 0, answers: [], results: [], placed: null };

export const currentItem = (st: PlacementState): PlacementItem | null =>
  st.placed === null ? STATIONS[st.station]?.items[st.item] ?? null : null;

/**
 * Records one tap. A station ends as soon as its outcome is certain. The child is never told
 * which way it went: the screen gives the same neutral "Next one" either way.
 */
export function placementAnswer(st: PlacementState, chosen: string): PlacementState {
  const cur = currentItem(st);
  if (!cur) return st;
  const answers = [...st.answers, chosen === cur.answer];
  const outcome = stationOutcome(answers);
  if (outcome === null) return { ...st, item: st.item + 1, answers };
  const results = [...st.results, outcome === "pass"];
  const placed = placementFrom(results);
  if (placed !== null) return { ...st, answers, results, placed };
  return { station: st.station + 1, item: 0, answers: [], results, placed: null };
}

// ---------- taps wait for the prompt ----------

/** If the audio engine never reports that the prompt started (or sound is off), taps open after this. */
export const PROMPT_FALLBACK_MS = 1200;
/** Pip says the prompt again after this long with no tap. */
export const IDLE_REPROMPT_MS = 8000;

/** Taps count only once the new prompt has started speaking, or after the fallback delay. */
export function canTap(now: number, askedAt: number, promptStarted: boolean, fallbackMs = PROMPT_FALLBACK_MS): boolean {
  return promptStarted || now - askedAt >= fallbackMs;
}

/** A sound-only stand-in from a TTS `sayAs` string: "aah, as in apple" -> "aah". Never the keyword. */
export function soundOnly(sayAs: string): string {
  return sayAs.split(/,|\bas in\b/i)[0].trim();
}

// ---------- what placement writes to the profile ----------

/**
 * The profile patch for placing a reader at `lesson`. Lessons before it that the child has not
 * actually played go into `skipped` (plan 2.4). `completed` is never written: it means played
 * and finished, nothing else.
 */
export interface PlacementWrite { placementLesson: number; currentLesson: number; xp: number; skipped: number[] }
export function placementWrite(lesson: number, completed: readonly number[] = []): PlacementWrite {
  const played = new Set(completed);
  const skipped: number[] = [];
  for (let n = 1; n < lesson; n++) if (!played.has(n)) skipped.push(n);
  return { placementLesson: lesson, currentLesson: lesson, xp: xpAtLessonStart(lesson), skipped };
}
