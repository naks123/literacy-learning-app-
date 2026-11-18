// Device speech, native, through expo-speech. The web build resolves speech.web.ts instead.

import * as Speech from "expo-speech";
import type { PlayHooks, Playback, SpeechBackend, SpeechOpts } from "../audio/queue";

function speak(text: string, opts: SpeechOpts, hooks: PlayHooks): Playback {
  let over = false;
  const end = (reason: Parameters<PlayHooks["onEnd"]>[0], detail?: string) => {
    if (!over) { over = true; hooks.onEnd(reason, detail); }
  };
  Speech.speak(text, {
    language: "en-US",
    rate: opts.stretch ? opts.rate * 0.7 : opts.rate,
    pitch: opts.pitch,
    voice: opts.voiceId,
    onStart: () => { if (!over) hooks.onStart(); },
    onDone: () => end("done"),
    onError: (e) => end("error", String(e?.message ?? e)),
    onStopped: () => end("done"),
  });
  return { stop: () => { if (!over) { over = true; void Speech.stop(); } } };
}

export const speechBackend: SpeechBackend = { available: () => true, speak };

export interface RawVoice { id: string; name: string; language: string }

export async function listVoices(): Promise<RawVoice[]> {
  try {
    const all = await Speech.getAvailableVoicesAsync();
    return all.map((v) => ({ id: v.identifier, name: v.name, language: v.language }));
  } catch {
    return [];
  }
}
