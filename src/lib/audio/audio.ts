import * as Speech from "expo-speech";
import { Platform } from "react-native";
import rendered from "../../../data/audio/rendered.json";
import { clipKey } from "./clipKey";
import { useSettings } from "../../store/settings";

// Audio manager: one queue so lines never overlap.
// Order of preference for each piece: a rendered or recorded file (data/audio/rendered.json,
// files in public/audio/), then the device voice. Run npm run audio:render to make files.
const CLIPS = rendered as Record<string, string>;
const AUDIO_BASE = `${process.env.EXPO_BASE_URL ?? ""}/audio/`;
/** The audio file for this exact line, if one has been rendered or recorded. */
export const clipFor = (text: string): string | undefined => CLIPS[clipKey(text)];

type Item = { text: string; pauseMs?: number };
let queue: Item[] = [];
let speaking = false;
let token = 0;
let endedAt = 0;
/** When the voice last finished a whole line (epoch ms). Used to time children's answers. */
export const lastSpeechEndedAt = () => endedAt;

function rate() {
  return useSettings.getState().slowVoice ? 0.8 : 0.98;
}
/** A brighter, higher pitch makes device voices sound friendlier and more playful to kids. */
function pitch() {
  return useSettings.getState().playfulVoice === false ? 1.0 : 1.25;
}

// ---------- voice choice ----------
// Device TTS voices vary a lot. Prefer natural/neural voices and skip macOS novelty voices
// (Zarvox, Bubbles...), which sound robotic or creepy to kids. Grown-ups can override in settings.
export interface VoiceOption { id: string; name: string }
const PREFERRED = [
  /\b(ana|jenny|aria|emma)\b.*(natural|neural|online)/i, /natural|neural|online/i, /premium|enhanced/i,
  /\b(ava|samantha|allison|susan|zoe|joelle|nicky|aria|jenny|emma|michelle)\b/i, /^google us english/i,
];
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|organ|superstar|trinoids|whisper|wobble|zarvox|fred|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i;
let voices: VoiceOption[] = [];
let autoVoice: string | undefined;

export async function loadVoices(): Promise<VoiceOption[]> {
  try {
    let all = await Speech.getAvailableVoicesAsync();
    if (!all.length && Platform.OS === "web") { await new Promise((r) => setTimeout(r, 400)); all = await Speech.getAvailableVoicesAsync(); }
    const en = all.filter((v) => /^en[-_]/i.test(v.language) && !NOVELTY.test(v.name));
    const score = (v: Speech.Voice) => {
      const i = PREFERRED.findIndex((re) => re.test(v.name));
      return (i < 0 ? 10 : i) + (/en[-_]us/i.test(v.language) ? 0 : 0.5);
    };
    en.sort((a, b) => score(a) - score(b));
    voices = en.map((v) => ({ id: v.identifier, name: `${v.name} (${v.language})` }));
    autoVoice = voices[0]?.id;
  } catch {
    voices = [];
  }
  return voices;
}
void loadVoices();

const currentVoice = () => useSettings.getState().voiceId ?? autoVoice;

function next(t: number) {
  if (t !== token) return;
  const item = queue.shift();
  if (!item) { speaking = false; endedAt = Date.now(); return; }
  speaking = true;
  if (!item.text) { setTimeout(() => next(t), item.pauseMs ?? 350); return; }
  const done = () => { setTimeout(() => next(t), item.pauseMs ?? 120); };
  const file = Platform.OS === "web" ? clipFor(item.text) : undefined;
  if (file) { playUrl(AUDIO_BASE + file, done, () => speakWeb(item.text, done)); return; }
  if (Platform.OS === "web") { speakWeb(item.text, done); return; }
  Speech.speak(item.text, {
    language: "en-US", rate: rate(), pitch: pitch(), voice: currentVoice(),
    onDone: done,
    onError: () => next(t),
    onStopped: () => undefined,
  });
}

// Web: talk to speechSynthesis directly and synchronously. expo-speech awaits the voice list
// first, which can hang in Chrome and also loses the tap that browsers require for audio.
type WebSynth = { speak: (u: unknown) => void; cancel: () => void; resume: () => void; speaking: boolean; pending: boolean; getVoices: () => { voiceURI: string; lang: string }[] };
let lastCancel = 0;
let lastLine: Item[] = [];
function speakWeb(text: string, done: () => void) {
  const g = globalThis as unknown as { speechSynthesis?: WebSynth; SpeechSynthesisUtterance?: new (t: string) => Record<string, unknown> };
  const synth = g.speechSynthesis;
  if (synthStuck || !synth || !g.SpeechSynthesisUtterance) { playClip(text, done); return; }
  const u = new g.SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate();
  u.pitch = pitch();
  const id = currentVoice();
  const v = id ? synth.getVoices().find((x) => x.voiceURI === id) : undefined;
  if (v) u.voice = v;
  let finished = false;
  let started = false;
  const finish = () => { if (!finished) { finished = true; clearTimeout(guard); clearTimeout(watchdog); done(); } };
  // Chrome sometimes never fires onend; don't let the queue stall.
  const guard = setTimeout(finish, 1500 + text.length * 90);
  // Chrome's link to the OS speech service can wedge: it reports "speaking" but no audio ever
  // starts. If speech hasn't started soon, switch this session to recorded clips (backup path).
  const watchdog = setTimeout(() => {
    if (started || finished) return;
    synthStuck = true;
    console.warn("[speech] browser speech did not start; using the audio backup");
    finished = true;
    clearTimeout(guard);
    synth.cancel();
    playClip(text, done);
  }, 1200);
  u.onstart = () => { started = true; };
  u.onend = finish;
  u.onerror = (e: { error?: string }) => {
    // "not-allowed" = the browser wants a tap first; the first tap anywhere replays this line.
    if (e?.error === "not-allowed") { needsUnlock = true; started = true; }
    else if (e?.error && e.error !== "interrupted" && e.error !== "canceled") console.warn("[speech]", e.error);
    finish();
  };
  synth.resume();
  // Chrome can drop an utterance queued in the same tick as cancel(); give it a moment.
  if (Date.now() - lastCancel < 60) setTimeout(() => synth.speak(u), 80);
  else synth.speak(u);
}

// ---------- audio backup: clips from the local speech helper (scripts/tts-server.mjs) ----------
// Plays through HTML audio, the same path as sound effects, so it works when speechSynthesis
// is stuck. TODO(team): point this at pre-generated files (ElevenLabs) for production.
let synthStuck = false;
let clip: { pause: () => void } | null = null;
function playClip(text: string, done: () => void) {
  const g = globalThis as unknown as { location?: { protocol: string; hostname: string } };
  if (!g.location) { done(); return; }
  const base = `${g.location.protocol}//${g.location.hostname}:8082`;
  playUrl(`${base}/tts?text=${encodeURIComponent(text)}${useSettings.getState().slowVoice ? "&slow=1" : ""}${useSettings.getState().playfulVoice === false ? "" : "&kid=1"}`, done,
    () => { console.warn("[speech] audio backup unavailable; start it with npm run tts"); done(); });
}

/** Play an audio file through HTML audio (web). Calls onFail if the file can't load. */
function playUrl(url: string, done: () => void, onFail: () => void) {
  const g = globalThis as unknown as { Audio?: new (src: string) => { play: () => Promise<void>; pause: () => void; playbackRate: number; onended: (() => void) | null; onerror: (() => void) | null } };
  if (!g.Audio) { onFail(); return; }
  const a = new g.Audio(url);
  if (useSettings.getState().slowVoice && url.startsWith(AUDIO_BASE)) a.playbackRate = 0.85;
  clip = a;
  let over = false;
  const end = (fn: () => void) => { if (!over) { over = true; if (clip === a) clip = null; fn(); } };
  a.onended = () => end(done);
  a.onerror = () => end(onFail);
  a.play().catch(() => { needsUnlock = true; end(done); });
}

let needsUnlock = false;
if (Platform.OS === "web") {
  const w = globalThis as unknown as { addEventListener?: (t: string, f: () => void, o?: unknown) => void };
  w.addEventListener?.("pointerdown", () => {
    if (!needsUnlock) return;
    needsUnlock = false;
    if (lastLine.length) say(...lastLine);
  }, { capture: true });
}

export function stopAll() {
  token++;
  queue = [];
  speaking = false;
  if (Platform.OS === "web") {
    const synth = (globalThis as unknown as { speechSynthesis?: { cancel: () => void; speaking: boolean; pending: boolean } }).speechSynthesis;
    if (synth && (synth.speaking || synth.pending)) { synth.cancel(); lastCancel = Date.now(); }
    clip?.pause();
    clip = null;
  } else Speech.stop();
}

/** Speak lines in order, replacing anything currently queued. */
export function say(...lines: (string | Item)[]) {
  if (!useSettings.getState().soundOn) return;
  stopAll();
  queue = lines.map((l) => (typeof l === "string" ? { text: l } : l));
  lastLine = [...queue];
  next(token);
}

export const isSpeaking = () => speaking;

export { phonemeText } from "./phonemeText";
import { phonemeText } from "./phonemeText";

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
