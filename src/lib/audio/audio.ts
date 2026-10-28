import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { PHONEME_INFO } from "../curriculum/phonemes";
import { useSettings } from "../../store/settings";

// Audio manager: one queue so lines never overlap. Uses TTS until recorded clips exist
// (see docs/AUDIO_RECORDING_GUIDE.md). TODO(team): swap phoneme TTS for recorded clips.

type Item = { text: string; pauseMs?: number };
let queue: Item[] = [];
let speaking = false;
let token = 0;

function rate() {
  return useSettings.getState().slowVoice ? 0.7 : 0.85;
}

function next(t: number) {
  if (t !== token) return;
  const item = queue.shift();
  if (!item) { speaking = false; return; }
  speaking = true;
  if (!item.text) { setTimeout(() => next(t), item.pauseMs ?? 350); return; }
  Speech.speak(item.text, {
    language: "en-US", rate: rate(), pitch: 1.1,
    onDone: () => { setTimeout(() => next(t), item.pauseMs ?? 120); },
    onError: () => next(t),
    onStopped: () => undefined,
  });
}

export function stopAll() {
  token++;
  queue = [];
  speaking = false;
  Speech.stop();
}

/** Speak lines in order, replacing anything currently queued. */
export function say(...lines: (string | Item)[]) {
  if (!useSettings.getState().soundOn) return;
  stopAll();
  queue = lines.map((l) => (typeof l === "string" ? { text: l } : l));
  next(token);
}

export const isSpeaking = () => speaking;

/** Spoken stand-in for a phoneme like "/sh/". */
export function phonemeText(p: string): string {
  const clean = p.replace(/\s*\([^)]*\)/g, "").trim();
  return PHONEME_INFO[clean]?.sayAs ?? clean.replace(/\//g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

/** "bus... b... u... s... bus!" with gaps between sounds. */
export function soundItOut(word: string, phonemes: string[]): Item[] {
  return [
    { text: word, pauseMs: 400 },
    ...phonemes.filter(Boolean).map((p) => ({ text: phonemeText(p), pauseMs: 350 })),
    { text: word },
  ];
}

// ---------- procedural SFX (web only; silent elsewhere) ----------
type Sfx = "tap" | "correct" | "tryAgain" | "star" | "levelUp" | "pop";
const NOTES: Record<Sfx, number[]> = {
  tap: [660], pop: [880], correct: [523, 659, 784], tryAgain: [300, 260], star: [988, 1319], levelUp: [523, 659, 784, 1047],
};
let ctx: AudioContext | null = null;

export function sfx(kind: Sfx) {
  if (Platform.OS !== "web" || !useSettings.getState().soundOn) return;
  try {
    const W = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = W.AudioContext ?? W.webkitAudioContext;
    if (!Ctor) return;
    ctx = ctx ?? new Ctor();
    const c = ctx;
    NOTES[kind].forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = kind === "tryAgain" ? "sine" : "triangle";
      o.frequency.value = f;
      const t0 = c.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g).connect(c.destination);
      o.start(t0);
      o.stop(t0 + 0.25);
    });
  } catch {
    // audio is optional
  }
}
