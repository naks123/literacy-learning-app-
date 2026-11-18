// Audio for the games, coded against WS3's contract (plan 2.2: phonemeItem, wordItem, soundsOnly,
// Item.onStart). Until WS3 merges, the current engine lacks those, so this file supplies compat
// versions. Once WS3 is in, its own functions are picked up automatically.
//
// Rule for every game: a blend or Read It prompt is built from soundsOnly() and never includes the
// whole word before the child answers.

import * as Engine from "../../lib/audio/audio";
import { PHONEME_INFO } from "../../lib/curriculum/phonemes";

/** One thing to say (WS3's Item, a superset of the current engine's). */
export type Item = { text: string; pauseMs?: number; clip?: string; onStart?: () => void; stretch?: boolean };
export type Line = string | Item;

interface Ws3Api {
  phonemeItem?: (id: string, opts?: { stretch?: boolean }) => Item;
  wordItem?: (word: string) => Item;
  soundsOnly?: (ids: string[]) => Item[];
  subscribeSpeaking?: (cb: (on: boolean) => void) => () => void;
}
const ws3 = Engine as unknown as Ws3Api;
/** True once WS3's engine (clips, onStart) is merged. */
export const engineHasItems = typeof ws3.phonemeItem === "function";

/** "/k/ (as in kit)" to "/k/". */
export const cleanId = (p: string) => p.replace(/\s*\([^)]*\)/g, "").trim();

/** The sound only, never "as in" a keyword (the current table has "aah, as in apple"). */
function soundText(id: string): string {
  const info = PHONEME_INFO[cleanId(id)];
  const base = info ? info.sayAs : Engine.phonemeText(id);
  return base.split(/,\s*as in\b/i)[0].trim();
}

export function phonemeItem(id: string, opts?: { stretch?: boolean }): Item {
  if (ws3.phonemeItem) return ws3.phonemeItem(cleanId(id), opts);
  return { text: soundText(id), stretch: opts?.stretch };
}

export function wordItem(word: string): Item {
  return ws3.wordItem ? ws3.wordItem(word) : { text: word.trim() };
}

/** The separate sounds with gaps. Never the whole word. */
export function soundsOnly(ids: readonly string[]): Item[] {
  if (ws3.soundsOnly) return ws3.soundsOnly([...ids]);
  return ids.filter(Boolean).map((p) => ({ ...phonemeItem(p, { stretch: true }), pauseMs: 350 }));
}

/** Slow sounds for a second listen: the first sound stretched, longer gaps. */
export function slowSounds(ids: readonly string[]): Item[] {
  return ids.filter(Boolean).map((p, k) => ({ ...phonemeItem(p, { stretch: true }), pauseMs: k === 0 ? 700 : 550 }));
}

// The current engine ignores onStart. Approximate it with timers so read-along highlights still move.
let timers: ReturnType<typeof setTimeout>[] = [];
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
const estimateMs = (it: Item) => (it.text ? 300 + it.text.length * 70 : 0) + (it.pauseMs ?? (it.text ? 120 : 350));

/** Say lines in order, replacing anything queued. Items with onStart get it called as they begin. */
export function speak(...lines: Line[]) {
  const items = lines.map((l): Item => (typeof l === "string" ? { text: l } : l));
  clearTimers();
  Engine.say(...items);
  if (engineHasItems) return;
  let t = 0;
  for (const it of items) {
    if (it.onStart) { const f = it.onStart; timers.push(setTimeout(f, t)); }
    t += estimateMs(it);
  }
}

export function stopSpeaking() {
  clearTimers();
  Engine.stopAll();
}

export const sfx = Engine.sfx;

/** True while Pip (or a sound) is still playing. */
export const isSpeaking = (): boolean => (typeof Engine.isSpeaking === "function" ? Engine.isSpeaking() : false);
