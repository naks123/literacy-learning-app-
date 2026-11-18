// Pre-made clip playback, native. Clips are not bundled into native builds yet (out of scope:
// the app ships web-first), so this plays a clip only when EXPO_BASE_URL is an absolute URL,
// using expo-audio. Otherwise it reports an error and the queue falls back to device speech.

import { createAudioPlayer } from "expo-audio";
import type { ClipBackend, PlayHooks, Playback } from "../audio/queue";
import { publicUrl } from "./publicUrl";

const remote = () => /^https?:\/\//.test(process.env.EXPO_BASE_URL ?? "");

function play(file: string, hooks: PlayHooks): Playback {
  let over = false;
  const end = (reason: Parameters<PlayHooks["onEnd"]>[0], detail?: string) => {
    if (!over) { over = true; hooks.onEnd(reason, detail); }
  };
  if (!remote()) {
    queueMicrotask(() => end("error", "no native clips"));
    return { stop: () => { over = true; } };
  }
  try {
    const player = createAudioPlayer({ uri: publicUrl(`audio/${file}`) });
    let started = false;
    const sub = player.addListener("playbackStatusUpdate", (st) => {
      if (st.playing && !started) { started = true; hooks.onStart(); }
      if (st.didJustFinish) { sub.remove(); player.remove(); end("done"); }
    });
    player.play();
    return { stop: () => { over = true; sub.remove(); player.pause(); player.remove(); } };
  } catch (e) {
    queueMicrotask(() => end("error", String(e)));
    return { stop: () => { over = true; } };
  }
}

export const clipBackend: ClipBackend = { play, preload: () => Promise.resolve(false) };

export async function fetchManifestJson(): Promise<unknown> {
  if (!remote()) return null;
  try {
    const r = await fetch(publicUrl("audio/manifest.json"));
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
