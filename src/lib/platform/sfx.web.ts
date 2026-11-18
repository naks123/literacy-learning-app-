// Sound effects for the web build, made in code with the Web Audio API (no audio files).
// Metro picks this file over sfx.ts on web. Keep the exported shape identical to sfx.ts.
// Effects share the one AudioContext in audioContext.web.ts with the speech clips.
//
// Sound design for 4 to 7 year olds: soft, short and warm. No noise bursts, no buzzers,
// nothing that sounds like a payout (the old "cha-ching" is gone).

import { getAudioContext } from "./audioContext.web";

export type Sfx = "tap" | "correct" | "tryAgain" | "star" | "levelUp" | "pop";

type Ctx = AudioContext;

/** One enveloped oscillator note. */
function note(c: Ctx, freq: number, at: number, len: number, peak: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + len + 0.03);
}

/** A marimba-like bar: a sine fundamental plus a quieter 3rd harmonic that dies away fast. */
function mallet(c: Ctx, freq: number, at: number, len: number, peak: number) {
  note(c, freq, at, len, peak);
  note(c, freq * 3, at, len * 0.25, peak * 0.3);
}

const SIMPLE: Record<"tap" | "pop" | "tryAgain", { f: number[]; peak: number; len: number }> = {
  tap: { f: [660], peak: 0.06, len: 0.12 },
  pop: { f: [880], peak: 0.08, len: 0.14 },
  // The try-again sound stays soft and low: a gentle nudge, never a buzzer.
  tryAgain: { f: [330, 294], peak: 0.09, len: 0.22 },
};

export function playSfx(kind: Sfx): void {
  try {
    const c = getAudioContext();
    if (!c) return;
    // Effects always follow a tap, so resuming here is allowed.
    if (c.state !== "running") void c.resume().catch(() => undefined);
    const t = c.currentTime + 0.01;
    if (kind === "correct") {
      // Two soft mallet notes rising a major third (C6 then E6).
      mallet(c, 1046.5, t, 0.45, 0.14);
      mallet(c, 1318.5, t + 0.11, 0.6, 0.13);
      return;
    }
    if (kind === "star") {
      mallet(c, 1318.5, t, 0.4, 0.11);
      mallet(c, 1568, t + 0.09, 0.5, 0.1);
      return;
    }
    if (kind === "levelUp") {
      // A short rising fanfare (C5 E5 G5, then C6 held a little longer).
      [523.25, 659.25, 783.99].forEach((f, i) => mallet(c, f, t + i * 0.11, 0.3, 0.12));
      mallet(c, 1046.5, t + 0.33, 0.9, 0.14);
      return;
    }
    const s = SIMPLE[kind];
    s.f.forEach((f, i) => note(c, f, t + i * 0.09, s.len, s.peak, kind === "tryAgain" ? "sine" : "triangle"));
  } catch {
    // effects are optional
  }
}
