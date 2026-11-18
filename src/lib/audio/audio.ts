// Audio manager: the public API every screen uses. One queue, so lines never overlap.
//
// Each line plays from a pre-made clip when public/audio/manifest.json has one (built by
// `npm run audio:build`), and from device speech otherwise. Phonemes play from recorded clips
// under public/audio/phonemes/ (see docs/AUDIO_RECORDING_GUIDE.md). Platform code lives only in
// src/lib/platform/* (clips, speech, audioContext, sfx); the queue logic is in ./queue.ts.
//
// CONTRACT (docs/plans/next-iteration.md 2.2): say, stopAll, sfx, phonemeText, soundItOut,
// loadVoices, isSpeaking, Item, phonemeItem, wordItem, soundsOnly, subscribeSpeaking, preloadClips.

import { PIP_LINES } from "../copy/pip";
import { PHONEME_INFO, type PhonemeInfo } from "../curriculum/phonemes";
import { onUserGesture } from "../platform/audioContext";
import { clipBackend, fetchManifestJson } from "../platform/clips";
import { playSfx, type Sfx } from "../platform/sfx";
import { listVoices, speechBackend } from "../platform/speech";
import { useSettings } from "../../store/settings";
import { compileTemplates, type Manifest, parseManifest, phonemeClipKey } from "./manifest";
import { type AudioIssue, createQueue, type Item } from "./queue";
import { CONTINUOUS, cleanPhonemeId, SOUND_PROMPT, soundOnlyText } from "./sounds";

export type { Item } from "./queue";
export type { AudioIssue } from "./queue";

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
    const all = await listVoices();
    const en = all.filter((v) => /^en[-_]/i.test(v.language) && !NOVELTY.test(v.name));
    const score = (v: { name: string; language: string }) => {
      const i = PREFERRED.findIndex((re) => re.test(v.name));
      return (i < 0 ? 10 : i) + (/en[-_]us/i.test(v.language) ? 0 : 0.5);
    };
    en.sort((a, b) => score(a) - score(b));
    voices = en.map((v) => ({ id: v.id, name: `${v.name} (${v.language})` }));
    autoVoice = voices[0]?.id;
  } catch {
    voices = [];
  }
  return voices;
}
void loadVoices();

// ---------- clip manifest ----------
let manifest: Manifest | null = null;
const manifestReady = fetchManifestJson().then((json) => { manifest = parseManifest(json); });

// ---------- problems are reported, never swallowed ----------
const issueSubs = new Set<(i: AudioIssue) => void>();
const issueCount: Partial<Record<AudioIssue["kind"], number>> = {};
function reportIssue(i: AudioIssue) {
  const n = (issueCount[i.kind] = (issueCount[i.kind] ?? 0) + 1);
  // Log the first of each kind and then every 20th, so a wedged engine does not flood the console.
  if (n === 1 || n % 20 === 0) console.warn(`[audio] ${i.kind} (x${n}): "${i.text.slice(0, 60)}"${i.detail ? ` ${i.detail}` : ""}`);
  issueSubs.forEach((f) => f(i));
}
/** For grown-up diagnostics: called whenever a line could not play the normal way. */
export function subscribeAudioIssues(cb: (i: AudioIssue) => void): () => void {
  issueSubs.add(cb);
  return () => { issueSubs.delete(cb); };
}

// ---------- the queue ----------
const queue = createQueue({
  clips: clipBackend,
  speech: speechBackend,
  manifest: { current: () => manifest, ready: manifestReady },
  speechOpts: () => ({ rate: rate(), pitch: pitch(), voiceId: useSettings.getState().voiceId ?? autoVoice }),
  onIssue: reportIssue,
  // Lines like "Let's trace {letter}!" play as the clip "Let's trace" plus the letter's own clip.
  templates: compileTemplates(Object.values(PIP_LINES).flat()),
});

// A browser that refused to play before the first tap gets the line replayed on that tap.
onUserGesture(() => queue.unlock());

export function stopAll() {
  queue.stopAll();
}

/** Speak lines in order, replacing anything currently queued. With sound off, nothing plays, the
 *  current line stops, and each item's onStart still fires (so tap gates and read-along move on). */
export function say(...lines: (string | Item)[]) {
  const items = lines.map((l) => (typeof l === "string" ? { text: l } : l));
  if (!useSettings.getState().soundOn) { queue.silent(items); return; }
  queue.say(items);
}

export const isSpeaking = () => queue.isSpeaking();

/** Called with true when Pip starts talking and false when the queue empties. Returns unsubscribe. */
export function subscribeSpeaking(cb: (on: boolean) => void): () => void {
  return queue.subscribeSpeaking(cb);
}

/** Warm the clip cache for lines that are about to be said (for example a lesson's next step). */
export function preloadClips(texts: string[]): Promise<void> {
  return queue.preload(texts);
}

// ---------- phonemes ----------
const cleanId = cleanPhonemeId;
const soundOnly = soundOnlyText;


type Info = PhonemeInfo & { continuous?: boolean };
const infoFor = (id: string) => (PHONEME_INFO as Record<string, Info | undefined>)[id];

/** Spoken stand-in for a phoneme like "/sh/": the sound only, never "as in". */
export function phonemeText(p: string): string {
  const clean = cleanId(p);
  const info = infoFor(clean);
  if (info) return soundOnly(info.sayAs);
  reportUnknown(clean);
  return clean.replace(/\//g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

/** A phoneme id missing from the phoneme table is spoken as plain letters; say so (once per id). */
const unknownSeen = new Set<string>();
function reportUnknown(id: string) {
  if (!id || unknownSeen.has(id)) return;
  unknownSeen.add(id);
  reportIssue({ kind: "unknown-phoneme", text: id, detail: "not in the phoneme table, spoken as letters" });
}

/**
 * A phoneme: the recorded clip "ph/<file>" when it exists, else its sound-only TTS stand-in.
 * A chunk with no single recording (file "") has no clip key and is spoken from its sayAs text.
 */
export function phonemeItem(id: string, opts?: { stretch?: boolean }): Item {
  const clean = cleanId(id);
  const info = infoFor(clean);
  const continuous = info?.continuous ?? CONTINUOUS.has(clean);
  const clip = info ? phonemeClipKey(info.file) : undefined;
  return {
    text: phonemeText(clean),
    ...(clip ? { clip } : {}),
    stretch: !!opts?.stretch && continuous,
  };
}

/**
 * A spoken prompt around a sound: copy line, the sound, then an optional copy line. The sound is
 * always its own phonemeItem (the human recording when there is one), never baked into a machine
 * clip of the sentence, so a recorded /k/ is never followed by a machine "kuh" with a schwa.
 *
 *   say(...promptWithSound(SOUND_PROMPT.listen, "/k/"), ...promptWithSound(SOUND_PROMPT.tapTheOne, "/k/"))
 *   say(...promptWithSound(SOUND_PROMPT.thatOneSays, tapped), ...promptWithSound(SOUND_PROMPT.listenAgain, target))
 *
 * soundRoundPrompt(id) is the first of these. Each copy line has a pre-made clip (audio:build).
 */
export function promptWithSound(before: string, phonemeId: string, after?: string): Item[] {
  const out: Item[] = [];
  if (before.trim()) out.push({ text: before, pauseMs: 150 });
  out.push({ ...phonemeItem(phonemeId), pauseMs: after ? 150 : 120 });
  if (after?.trim()) out.push({ text: after });
  return out;
}

/** "Listen! [sound]. Tap the one that says [sound]." for the sound round (WS5's call site). */
export function soundRoundPrompt(phonemeId: string): Item[] {
  return [
    ...promptWithSound(SOUND_PROMPT.listen, phonemeId).map((x, i) => (i === 1 ? { ...x, pauseMs: 400 } : x)),
    ...promptWithSound(SOUND_PROMPT.tapTheOne, phonemeId),
  ];
}

/** A whole word. */
export function wordItem(word: string): Item {
  return { text: word.trim() };
}

/** The sounds with gaps between them, stretched for blending. Never the whole word. */
export function soundsOnly(phonemeIds: string[]): Item[] {
  return phonemeIds.filter(Boolean).map((p) => ({ ...phonemeItem(p, { stretch: true }), pauseMs: 350 }));
}

/** "b... u... s... bus!": the sounds with gaps, then the word. The keyword is never included. */
export function soundItOut(word: string, phonemeIds: string[]): Item[] {
  return [...soundsOnly(phonemeIds), wordItem(word)];
}

// ---------- sound effects ----------
// Made in code per platform (src/lib/platform/sfx*). "correct" is a soft two-note chime.
export type { Sfx } from "../platform/sfx";

export function sfx(kind: Sfx) {
  if (!useSettings.getState().soundOn) return;
  playSfx(kind);
}
