// Pure helpers for phoneme text, shared by the audio engine and scripts/build-audio.ts.

/** "/ă/ (as in apple)" gives "/ă/". */
export const cleanPhonemeId = (p: string) => p.replace(/\s*\([^)]*\)/g, "").trim();

/** Only the sound: "aah, as in apple" gives "aah". The keyword is never part of a sound. */
export const soundOnlyText = (sayAs: string) => sayAs.split(",")[0].replace(/\bas in\b.*$/i, "").trim();

/** Every /.../ id inside a lesson's phoneme field: "/ā/ /ē/ (open)" gives ["/ā/", "/ē/"]. */
export const phonemeIdsIn = (field: string) => [...cleanPhonemeId(field).matchAll(/\/[^/\s]+\//g)].map((m) => m[0]);

/** Sounds you can hold (stretch) while blending. Used until the phoneme table carries `continuous`. */
export const CONTINUOUS = new Set([
  "/m/", "/n/", "/s/", "/z/", "/f/", "/v/", "/l/", "/r/", "/sh/", "/th/", "/TH/", "/zh/", "/ng/",
  "/ă/", "/ĕ/", "/ĭ/", "/ŏ/", "/ŭ/", "/ā/", "/ē/", "/ī/", "/ō/", "/oo/", "/ŏŏ/", "/aw/", "/er/", "/ar/", "/or/",
]);

/**
 * Copy lines that are spoken around a sound (see promptWithSound in audio.ts). Each gets its own
 * clip from audio:build; the sound between them is always the phoneme's own item.
 */
export const SOUND_PROMPT = {
  listen: "Listen!",
  tapTheOne: "Tap the one that says",
  tapEvery: "Tap every one that says",
  thatOneSays: "Hmm, that one says",
  listenAgain: "Listen again:",
  itSays: "It says",
} as const;
