// Pre-made clip playback for the web build: fetch, decodeAudioData, play through the shared
// AudioContext. Decoded buffers live in an LRU cache capped by bytes. Metro picks this over clips.ts on web.
// Every play() calls hooks.onEnd exactly once, always asynchronously.

import type { ClipBackend, PlayHooks, Playback } from "../audio/queue";
import { ensureRunning, getAudioContext } from "./audioContext.web";
import { publicUrl } from "./publicUrl";

/** Decoded buffers are Float32 at the context rate (48 kHz on Chromebooks and iPads), about
 *  190 KB per second of audio. Cap the cache by bytes so a 2 GB iPad is never squeezed. */
const MAX_CACHE_BYTES = 40 * 1024 * 1024;
const LOAD_TIMEOUT_MS = 4000;
interface Entry { p: Promise<AudioBuffer>; bytes: number }
const cache = new Map<string, Entry>();
let cachedBytes = 0;

function decode(c: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  // Older Safari only supports the callback form; newer browsers return a promise too.
  return new Promise((resolve, reject) => {
    const p = c.decodeAudioData(data, resolve, (e) => reject(e ?? new Error("decode failed")));
    if (p && typeof p.then === "function") p.then(resolve, reject);
  });
}

function evict(file: string, e?: Entry) {
  const had = cache.get(file);
  if (!had || (e && had !== e)) return;
  cache.delete(file);
  cachedBytes -= had.bytes;
}

/** Least recently used first, until the decoded audio fits the byte cap (always keeps `keep`). */
function trim(keep: string) {
  for (const k of cache.keys()) {
    if (cachedBytes <= MAX_CACHE_BYTES) break;
    if (k !== keep) evict(k);
  }
}

/**
 * Fetch and decode one clip, shared by every caller. A fetch that hangs past the timeout is
 * aborted and dropped from the cache, so the next play of that file tries the network again
 * instead of waiting on the same dead request. A failure is never cached.
 */
function load(c: AudioContext, file: string): Promise<AudioBuffer> {
  const hit = cache.get(file);
  if (hit) {
    cache.delete(file);
    cache.set(file, hit); // most recently used goes last
    return hit.p;
  }
  const abort = typeof AbortController === "function" ? new AbortController() : null;
  const entry: Entry = { p: Promise.resolve(null as unknown as AudioBuffer), bytes: 0 };
  const timer = setTimeout(() => { abort?.abort(); evict(file, entry); }, LOAD_TIMEOUT_MS);
  entry.p = fetch(publicUrl(`audio/${file}`), abort ? { signal: abort.signal } : undefined)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    })
    .then((data) => decode(c, data));
  entry.p.then((buf) => {
    clearTimeout(timer);
    if (cache.get(file) !== entry) return;
    entry.bytes = buf.length * buf.numberOfChannels * 4;
    cachedBytes += entry.bytes;
    trim(file);
  }, () => { clearTimeout(timer); evict(file, entry); });
  cache.set(file, entry);
  return entry.p;
}

/** For tests and diagnostics. */
export const __clipCache = () => ({ files: [...cache.keys()], bytes: cachedBytes });

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

function play(file: string, hooks: PlayHooks): Playback {
  let over = false;
  let src: AudioBufferSourceNode | null = null;
  let guard: ReturnType<typeof setTimeout> | undefined;
  const end = (reason: Parameters<PlayHooks["onEnd"]>[0], detail?: string) => {
    if (over) return;
    over = true;
    clearTimeout(guard);
    hooks.onEnd(reason, detail);
  };
  const c = getAudioContext();
  if (!c) {
    queueMicrotask(() => end("error", "no Web Audio"));
    return { stop: () => { over = true; } };
  }
  withTimeout(load(c, file), LOAD_TIMEOUT_MS)
    .then(async (buffer) => {
      if (over) return;
      if (!(await ensureRunning(c))) { end("blocked"); return; }
      if (over) return;
      const s = c.createBufferSource();
      s.buffer = buffer;
      s.connect(c.destination);
      s.onended = () => end("done");
      src = s;
      s.start();
      hooks.onStart();
      // Safari can drop onended after an interruption; the clip length is known, so cap it.
      guard = setTimeout(() => end("done"), buffer.duration * 1000 + 700);
    })
    .catch((e: unknown) => end("error", e instanceof Error ? e.message : String(e)));
  return {
    stop: () => {
      over = true;
      clearTimeout(guard);
      try { src?.stop(); } catch { /* already stopped */ }
    },
  };
}

function preload(file: string): Promise<boolean> {
  const c = getAudioContext();
  if (!c) return Promise.resolve(false);
  return load(c, file).then(() => true, () => false);
}

export const clipBackend: ClipBackend = { play, preload };

/** Fetch public/audio/manifest.json. Resolves null when there is none (no clips built yet). */
export async function fetchManifestJson(): Promise<unknown> {
  try {
    const r = await withTimeout(fetch(publicUrl("audio/manifest.json")), LOAD_TIMEOUT_MS);
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}
