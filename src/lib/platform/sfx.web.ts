// Sound effects for the web build, made in code with the Web Audio API (no audio files).
// Metro picks this file over sfx.ts on web. Keep the exported shape identical to sfx.ts.

export type Sfx = "tap" | "correct" | "tryAgain" | "star" | "levelUp" | "pop";

type Ctx = AudioContext;
let ctx: Ctx | null = null;

function context(): Ctx | null {
  const W = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = W.AudioContext ?? W.webkitAudioContext;
  if (!Ctor) return null;
  ctx = ctx ?? new Ctor();
  // iPad Safari and Chrome start the context suspended until a tap, and Safari reports
  // "interrupted" after a screen lock or tab switch; sfx always follow a tap, so resume here.
  if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
  return ctx;
}

/** One enveloped oscillator note. */
function note(c: Ctx, freq: number, at: number, len: number, peak: number, type: OscillatorType = "triangle") {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + len + 0.03);
}

/** A bell: the note plus quieter shimmering overtones that ring out. */
function bell(c: Ctx, freq: number, at: number, len: number, peak: number) {
  note(c, freq, at, len, peak, "sine");
  note(c, freq * 2, at, len * 0.7, peak * 0.45, "sine");
  note(c, freq * 3.01, at, len * 0.45, peak * 0.22, "sine");
}

/** A short burst of filtered noise: the "cha" of a cha-ching. */
function shake(c: Ctx, at: number, len: number, peak: number) {
  const frames = Math.max(1, Math.floor(c.sampleRate * len));
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = c.createBufferSource();
  src.buffer = buf;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5000;
  const g = c.createGain();
  g.gain.value = peak;
  src.connect(hp).connect(g).connect(c.destination);
  src.start(at);
}

const SIMPLE: Record<Exclude<Sfx, "correct" | "levelUp">, number[]> = {
  tap: [660], pop: [880], tryAgain: [300, 260], star: [988, 1319],
};

export function playSfx(kind: Sfx): void {
  try {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.01;
    if (kind === "correct") {
      // Cha-ching: a quick shake, then two bright bells a fourth apart that ring out.
      shake(c, t, 0.07, 0.1);
      bell(c, 1318.5, t + 0.06, 0.32, 0.13);
      bell(c, 1760, t + 0.16, 0.65, 0.15);
      return;
    }
    if (kind === "levelUp") {
      // A rising fanfare that lands on a ringing top note.
      [523.25, 659.25, 783.99].forEach((f, i) => note(c, f, t + i * 0.1, 0.24, 0.12));
      bell(c, 1046.5, t + 0.3, 0.8, 0.14);
      shake(c, t + 0.3, 0.09, 0.07);
      return;
    }
    // The try-again sound stays soft and low: a gentle nudge, never a buzzer.
    SIMPLE[kind].forEach((f, i) => note(c, f, t + i * 0.09, 0.22, kind === "tap" ? 0.07 : 0.11, kind === "tryAgain" ? "sine" : "triangle"));
  } catch {
    // audio is optional
  }
}
