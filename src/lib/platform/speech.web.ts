// Device speech for the web build, through window.speechSynthesis directly (expo-speech waits
// for the voice list first, which can hang in Chrome and loses the tap browsers require).
// Event driven: no polling. Every speak() calls hooks.onEnd exactly once:
//   "done"     finished (or Chrome forgot onend, caught by a length-based guard)
//   "blocked"  the browser wants a tap first: "not-allowed", or (iOS) it silently ignored a line
//              spoken before the page's first user gesture. The queue replays it on the tap.
//   "stalled"  Chrome's speech service is wedged: it never started, even after one retry
//   "error"    anything else
// Metro picks this file over speech.ts on web.

import type { PlayHooks, Playback, SpeechBackend, SpeechOpts } from "../audio/queue";
import { gestureCount, hasUserActivation, onUserGesture } from "./audioContext.web";

interface Utter {
  text: string; lang: string; rate: number; pitch: number; voice: unknown;
  onstart: (() => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null;
}
interface Synth {
  speak: (u: Utter) => void; cancel: () => void; resume: () => void;
  speaking: boolean; pending: boolean;
  getVoices: () => { voiceURI: string; name: string; lang: string }[];
  addEventListener?: (t: string, f: () => void) => void;
  removeEventListener?: (t: string, f: () => void) => void;
}
const G = globalThis as unknown as { speechSynthesis?: Synth; SpeechSynthesisUtterance?: new (t: string) => Utter };

const FIRST_START_MS = 1500;
const AFTER_STALL_START_MS = 900;
let lastCancel = 0;
/** After a stall, later lines get one shorter try each (0.9 s instead of 1.5 s plus a retry).
 *  There is no "rest" that turns speech off: a child is never silenced, only made to wait 0.9 s.
 *  Every user gesture clears this, so the line a tap starts always gets the full first try. */
let stalledBefore = false;
let seenGestures = -1;
/** Chrome garbage-collects utterances nobody references and then never fires onend. */
let live: Utter | null = null;
/** A line spoken before the first gesture that has not started yet: re-spoken inside the tap. */
let retryInGesture: (() => void) | null = null;

/** Forget earlier stalls whenever the child has tapped since we last looked. */
function syncGesture() {
  const g = gestureCount();
  if (g !== seenGestures) { seenGestures = g; stalledBefore = false; }
}

onUserGesture(() => {
  syncGesture();
  const r = retryInGesture;
  retryInGesture = null;
  r?.();
});

/** For tests: the state the watchdog uses. */
export const __speechState = () => ({ stalledBefore, waitingForGesture: retryInGesture !== null });

function cancel(s: Synth) {
  if (s.speaking || s.pending) { s.cancel(); lastCancel = Date.now(); }
}

function speak(text: string, opts: SpeechOpts, hooks: PlayHooks): Playback {
  const s = G.speechSynthesis;
  const Ctor = G.SpeechSynthesisUtterance;
  let over = false;
  let active: Utter | null = null;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let guard: ReturnType<typeof setTimeout> | undefined;
  let delay: ReturnType<typeof setTimeout> | undefined;
  let mine: (() => void) | null = null; // this line's retryInGesture, if any
  const clear = () => {
    clearTimeout(watchdog); clearTimeout(guard); clearTimeout(delay);
    if (mine && retryInGesture === mine) retryInGesture = null;
  };
  const end = (reason: Parameters<PlayHooks["onEnd"]>[0], detail?: string) => {
    if (over) return;
    over = true;
    clear();
    if (live === active) live = null;
    active = null;
    hooks.onEnd(reason, detail);
  };
  if (!s || !Ctor) {
    queueMicrotask(() => end("error", "no speechSynthesis"));
    return { stop: () => { over = true; } };
  }
  const rate = opts.stretch ? opts.rate * 0.7 : opts.rate;

  syncGesture();
  const attempt = (n: number, inGesture = false) => {
    if (over) return;
    // iOS ignores speak() before the page's first user gesture: no events, no "not-allowed".
    const beforeActivation = !hasUserActivation();
    const u = new Ctor(text);
    u.lang = "en-US";
    u.rate = rate;
    u.pitch = opts.pitch;
    const v = opts.voiceId ? s.getVoices().find((x) => x.voiceURI === opts.voiceId) : undefined;
    if (v) u.voice = v;
    active = u;
    live = u;
    let started = false;
    u.onstart = () => {
      if (active !== u || over) return;
      started = true;
      stalledBefore = false;
      if (retryInGesture === respeak) retryInGesture = null;
      clearTimeout(watchdog);
      hooks.onStart();
      // Chrome sometimes never fires onend; a generous length-based cap keeps the queue moving.
      guard = setTimeout(() => end("done"), (2500 + text.length * 110) / Math.max(0.5, rate));
    };
    u.onend = () => { if (active === u) end("done"); };
    u.onerror = (e) => {
      if (active !== u) return; // an utterance we replaced or cancelled
      if (e?.error === "not-allowed") end("blocked");
      else if (e?.error === "interrupted" || e?.error === "canceled") end("done");
      else end("error", e?.error);
    };
    // Chrome's link to the OS speech service can wedge: it reports "speaking" but never starts.
    // Cancel and retry once (that often clears it), then give up on this line. After a stall,
    // later lines get one shorter try each.
    // A line spoken before the first gesture is re-spoken inside the tap that comes first.
    const respeak = () => {
      if (started || over || active !== u) return;
      clearTimeout(watchdog);
      cancel(s);
      attempt(n, true);
    };
    if (beforeActivation) { retryInGesture = respeak; mine = respeak; }
    watchdog = setTimeout(() => {
      if (started || over || active !== u) return;
      cancel(s);
      if (retryInGesture === respeak) retryInGesture = null;
      // Not a stall: the browser is waiting for a tap. The queue replays the line on it, and
      // this never counts against later lines.
      if (beforeActivation && !hasUserActivation()) { end("blocked", "no user gesture yet"); return; }
      if (n === 1 && !stalledBefore) { attempt(2); return; }
      stalledBefore = true;
      end("stalled");
    }, stalledBefore ? AFTER_STALL_START_MS : FIRST_START_MS);
    s.resume();
    // Chrome can drop an utterance queued in the same tick as cancel(); give it a moment. Not
    // inside a gesture, though: iOS only accepts speak() synchronously within the tap.
    if (!inGesture && Date.now() - lastCancel < 60) delay = setTimeout(() => { if (!over && active === u) s.speak(u); }, 80);
    else s.speak(u);
  };
  attempt(1);

  return {
    stop: () => {
      if (over) return;
      over = true;
      clear();
      active = null;
      cancel(s);
    },
  };
}

export const speechBackend: SpeechBackend = {
  available: () => !!G.speechSynthesis && !!G.SpeechSynthesisUtterance,
  speak,
};

export interface RawVoice { id: string; name: string; language: string }

/** The device's voices. Chrome fills the list late, so wait briefly for "voiceschanged". */
export function listVoices(): Promise<RawVoice[]> {
  const s = G.speechSynthesis;
  if (!s) return Promise.resolve([]);
  const read = () => s.getVoices().map((v) => ({ id: v.voiceURI, name: v.name, language: v.lang }));
  const now = read();
  if (now.length || !s.addEventListener) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => { s.removeEventListener?.("voiceschanged", done); clearTimeout(t); resolve(read()); };
    const t = setTimeout(done, 1200);
    s.addEventListener?.("voiceschanged", done);
  });
}
