// The speech queue: one line at a time, never overlapping. Pure logic; the platform layer
// (src/lib/platform/clips*, speech*) is passed in, so tests can drive it with fakes.
//
// For each item the queue tries, in order:
//   1. a pre-made clip from the manifest (the item's clip key, then its text, then its sentences)
//   2. device speech, if a clip is missing or fails to load
//   3. nothing, but it reports the problem and moves on: the queue never stalls
//
// Every backend promises to call onEnd exactly once. The queue also keeps its own guard timer
// per item, so a backend that never reports back cannot freeze a lesson.

import { type ClipEntry, type Manifest, resolveClips, type Template } from "./manifest";

export type Item = {
  text: string;
  pauseMs?: number;
  /** A clip key such as "ph/a_short"; checked before the text. */
  clip?: string;
  /** Fires when this item's audio actually starts (clip or speech), for read-along. */
  onStart?: () => void;
  /** Hold continuous sounds longer (blending). */
  stretch?: boolean;
};

export type EndReason = "done" | "blocked" | "error" | "stalled";
export interface PlayHooks { onStart: () => void; onEnd: (reason: EndReason, detail?: string) => void }
export interface Playback { stop: () => void }

export interface ClipBackend {
  /** Play public/audio/<file>. "blocked" means the browser wants a tap before audio can start. */
  play(file: string, hooks: PlayHooks): Playback;
  preload(file: string): Promise<boolean>;
}
export interface SpeechOpts { rate: number; pitch: number; voiceId?: string; stretch?: boolean }
export interface SpeechBackend {
  available(): boolean;
  speak(text: string, opts: SpeechOpts, hooks: PlayHooks): Playback;
}

export type AudioIssueKind = "clip-failed" | "speech-stalled" | "speech-error" | "no-voice" | "guard" | "unknown-phoneme";
export interface AudioIssue { kind: AudioIssueKind; text: string; detail?: string }

export interface Timers { set: (f: () => void, ms: number) => unknown; clear: (h: unknown) => void }

export interface QueueDeps {
  clips: ClipBackend;
  speech: SpeechBackend;
  /** current() is null until the manifest has loaded (or failed to load). */
  manifest: { current: () => Manifest | null; ready: Promise<unknown> };
  speechOpts: () => SpeechOpts;
  onIssue?: (issue: AudioIssue) => void;
  /** How long the first line waits for the manifest before using device speech. */
  manifestWaitMs?: number;
  /** Copy-line templates ("Let's trace {letter}!"), stitched at runtime from their pieces. */
  templates?: readonly Template[];
  timers?: Timers;
}

export interface Queue {
  say(lines: Item[]): void;
  /** Sound is off: stop the current line, play nothing, but still fire each item's onStart in
   *  order (spaced by its pause), so tap gates and read-along never wait for audio that is muted. */
  silent(lines: Item[]): void;
  stopAll(): void;
  isSpeaking(): boolean;
  subscribeSpeaking(cb: (on: boolean) => void): () => void;
  /** Call on a user gesture: replays the last line if the browser had blocked it. */
  unlock(): void;
  preload(texts: (string | Item)[]): Promise<void>;
}

const defaultTimers: Timers = {
  set: (f, ms) => setTimeout(f, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** Upper bound for one item before the queue gives up on it. Generous: backends have tighter guards. */
export function guardMs(text: string, clips: ClipEntry[] | null): number {
  const clipMs = clips?.reduce((n, c) => n + (c.ms || 3000), 0);
  return (clipMs ?? 0) + 6000 + text.length * 120;
}

export function createQueue(deps: QueueDeps): Queue {
  const T = deps.timers ?? defaultTimers;
  let token = 0;
  let items: Item[] = [];
  let current: Playback | null = null;
  let timer: unknown = null;
  let guard: unknown = null;
  let speaking = false;
  let blocked = false;
  let manifestWaited = false;
  let lastLine: Item[] = [];
  const subs = new Set<(on: boolean) => void>();

  const issue = (i: AudioIssue) => deps.onIssue?.(i);
  function setSpeaking(on: boolean) {
    if (on === speaking) return;
    speaking = on;
    subs.forEach((f) => f(on));
  }
  function clearTimers() {
    if (timer != null) { T.clear(timer); timer = null; }
    if (guard != null) { T.clear(guard); guard = null; }
  }

  function stopAll() {
    token++;
    items = [];
    clearTimers();
    const c = current;
    current = null;
    c?.stop();
    setSpeaking(false);
  }

  function say(lines: Item[]) {
    stopAll();
    blocked = false;
    if (!lines.length) return;
    items = [...lines];
    lastLine = [...lines];
    setSpeaking(true);
    const t = token;
    if (deps.manifest.current() || manifestWaited) { next(t); return; }
    // First line of the session: give the manifest a moment so it can play from a clip.
    let go = false;
    let wait: unknown = null;
    const proceed = () => {
      if (go) return;
      go = true;
      manifestWaited = true;
      if (wait != null) T.clear(wait);
      if (t === token) next(t);
    };
    wait = T.set(proceed, deps.manifestWaitMs ?? 1200);
    deps.manifest.ready.then(proceed, proceed);
  }

  function silent(lines: Item[]) {
    stopAll();
    blocked = false;
    const t = token;
    let at = 0;
    lines.forEach((item, i) => {
      if (i === 0) { item.onStart?.(); return; }
      at += lines[i - 1].pauseMs ?? 120;
      T.set(() => { if (t === token) item.onStart?.(); }, at);
    });
  }

  function next(t: number) {
    if (t !== token) return;
    clearTimers();
    const item = items.shift();
    if (!item) { current = null; setSpeaking(false); return; }
    if (!item.text.trim() && !item.clip) { pause(t, item.pauseMs ?? 350); return; }
    const m = deps.manifest.current();
    const clips = m ? resolveClips(m, item, deps.templates) : null;
    prefetch(items[0]);
    const state = { begun: false };
    armGuard(t, item, state, guardMs(item.text, clips));
    if (clips) playClips(t, item, clips, 0, state);
    else speak(t, item, state);
  }

  /** The queue's own guard: if a backend never reports back, skip the item and keep going. */
  function armGuard(t: number, item: Item, state: { begun: boolean }, ms: number) {
    if (guard != null) T.clear(guard);
    guard = T.set(() => {
      if (t !== token) return;
      guard = null;
      const c = current;
      current = null;
      c?.stop();
      issue({ kind: "guard", text: item.text });
      fireStart(item, state);
      pause(t, item.pauseMs ?? 120);
    }, ms);
  }

  function pause(t: number, ms: number) {
    if (guard != null) { T.clear(guard); guard = null; }
    timer = T.set(() => { timer = null; next(t); }, ms);
  }
  const after = (t: number, item: Item) => pause(t, item.pauseMs ?? 120);
  function fireStart(item: Item, state: { begun: boolean }) {
    if (state.begun) return;
    state.begun = true;
    item.onStart?.();
  }

  function playClips(t: number, item: Item, clips: ClipEntry[], i: number, state: { begun: boolean }) {
    let settled = false;
    const pb = deps.clips.play(clips[i].file, {
      onStart: () => { if (t === token) fireStart(item, state); },
      onEnd: (reason, detail) => {
        if (settled) return;
        settled = true;
        if (t !== token) return;
        current = null;
        if (reason === "done") {
          if (i + 1 < clips.length) playClips(t, item, clips, i + 1, state);
          else after(t, item);
          return;
        }
        if (reason === "blocked") { block(); return; }
        issue({ kind: "clip-failed", text: item.text, detail: `${clips[i].file}: ${detail ?? reason}` });
        // A clip that fails before it starts falls back to device speech for the same line,
        // with a fresh guard: the clip's load timeout must not eat the speech attempt's time.
        if (state.begun) after(t, item);
        else { armGuard(t, item, state, guardMs(item.text, null)); speak(t, item, state); }
      },
    });
    if (!settled) current = pb;
  }

  function speak(t: number, item: Item, state: { begun: boolean }) {
    const text = item.text.trim();
    if (!text || !deps.speech.available()) {
      if (text) issue({ kind: "no-voice", text });
      fireStart(item, state);
      after(t, item);
      return;
    }
    let settled = false;
    const pb = deps.speech.speak(text, { ...deps.speechOpts(), stretch: item.stretch }, {
      onStart: () => { if (t === token) fireStart(item, state); },
      onEnd: (reason, detail) => {
        if (settled) return;
        settled = true;
        if (t !== token) return;
        current = null;
        if (reason === "blocked") { block(); return; }
        if (reason !== "done") {
          issue({ kind: reason === "stalled" ? "speech-stalled" : "speech-error", text, detail });
          fireStart(item, state);
        }
        after(t, item);
      },
    });
    if (!settled) current = pb;
  }

  /** The browser refused to play before a tap: stop here and replay the line on the next tap. */
  function block() {
    blocked = true;
    items = [];
    clearTimers();
    current = null;
    setSpeaking(false);
  }

  function resolveFor(x: string | Item): ClipEntry[] | null {
    const m = deps.manifest.current();
    return m ? resolveClips(m, typeof x === "string" ? { text: x } : x, deps.templates) : null;
  }
  function prefetch(item?: Item) {
    if (!item) return;
    resolveFor(item)?.forEach((c) => { void deps.clips.preload(c.file).catch(() => false); });
  }

  return {
    say,
    silent,
    stopAll,
    isSpeaking: () => speaking,
    subscribeSpeaking(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    unlock() {
      if (blocked && lastLine.length) say(lastLine);
    },
    async preload(texts) {
      if (!deps.manifest.current()) await deps.manifest.ready.catch(() => undefined);
      const files = new Set<string>();
      texts.forEach((x) => resolveFor(x)?.forEach((c) => files.add(c.file)));
      await Promise.all([...files].map((f) => deps.clips.preload(f).catch(() => false)));
    },
  };
}
