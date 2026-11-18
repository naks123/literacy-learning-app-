// Test double for src/lib/audio/audio (the current engine's surface). It records every say() call
// so tests can check exactly what a child would hear, and in what order.
// Use from a test file: jest.mock("../src/lib/audio/audio", () => require("./helpers/audioMock").audioMock);

export interface Heard { text: string; clip?: string; stretch?: boolean }

/** Every say() call, in order, as the list of items it was given. */
export const said: Heard[][] = [];
/** Every sound effect played, in order. */
export const effects: string[] = [];

const norm = (i: string | Heard): Heard => (typeof i === "string" ? { text: i } : i);

/** Set to make the engine report that Pip is still talking. */
export const engineState = { speaking: false };

export const audioMock = {
  say: (...items: (string | Heard)[]) => { said.push(items.map(norm)); },
  stopAll: () => undefined,
  sfx: (kind: string) => { effects.push(kind); },
  isSpeaking: () => engineState.speaking,
  phonemeText: (p: string) => p.replace(/\//g, ""),
  loadVoices: async () => [],
  soundItOut: (word: string) => [{ text: word }],
};

export function resetAudio() {
  said.length = 0;
  engineState.speaking = false;
  effects.length = 0;
}

/** Everything said so far, flattened, lowercased and trimmed. */
export const heardTexts = () => said.flat().map((i) => i.text.trim().toLowerCase()).filter(Boolean);

/** True when any single item said so far is exactly `word` (the whole word, not a sound). */
export const heardWord = (word: string) => heardTexts().includes(word.toLowerCase());
