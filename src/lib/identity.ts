// A pre-reader finds their own profile by picture (audit A-P0-4). The generated nickname
// "<Adjective> <Animal> <NN>" gives the animal; the adjective gives the disc color plus a
// pattern, so two children never share a picture and color-blind children can still tell them apart.

import type { ToneName } from "../theme/tokens";

export type AnimalId = "otter" | "panda" | "koala" | "llama" | "robin" | "turtle" | "puffin" | "fox" | "hippo" | "seal" | "duckling" | "lamb";
export type DiscPattern = "plain" | "dots" | "stripes";

export const ANIMAL_IDS: AnimalId[] = ["otter", "panda", "koala", "llama", "robin", "turtle", "puffin", "fox", "hippo", "seal", "duckling", "lamb"];

/** Adjective (lower case) to its disc. Every (tone, pattern) pair is used once. Mirrors the generator's list in profiles.ts. */
export const ADJECTIVE_DISC: Record<string, { tone: ToneName; pattern: DiscPattern }> = {
  sunny: { tone: "marigold", pattern: "plain" },
  bouncy: { tone: "tomato", pattern: "dots" },
  happy: { tone: "leaf", pattern: "plain" },
  brave: { tone: "pond", pattern: "stripes" },
  cozy: { tone: "rose", pattern: "plain" },
  sparkly: { tone: "plum", pattern: "dots" },
  zippy: { tone: "teal", pattern: "stripes" },
  giggly: { tone: "marigold", pattern: "dots" },
  jolly: { tone: "tomato", pattern: "stripes" },
  lucky: { tone: "leaf", pattern: "dots" },
  merry: { tone: "rose", pattern: "stripes" },
  snuggly: { tone: "pond", pattern: "plain" },
};

export interface ReaderPicture { animal: AnimalId; tone: ToneName; pattern: DiscPattern; adjective: string }

function parse(nickname: string): { adjective: string; animal: AnimalId } | null {
  const m = nickname.trim().toLowerCase().match(/^([a-z]+)\s+([a-z]+)/);
  if (!m) return null;
  const [, adjective, animal] = m;
  if (!ADJECTIVE_DISC[adjective] || !ANIMAL_IDS.includes(animal as AnimalId)) return null;
  return { adjective, animal: animal as AnimalId };
}

/** The child's own picture, or null for a nickname the generator did not make. */
export function readerPicture(nickname: string): ReaderPicture | null {
  const p = parse(nickname);
  if (!p) return null;
  const disc = ADJECTIVE_DISC[p.adjective];
  return { animal: p.animal, tone: disc.tone, pattern: disc.pattern, adjective: p.adjective };
}

/** "<adjective>|<animal>": two readers on one device must never share this. Falls back to the whole nickname. */
export function pictureKey(nickname: string): string {
  const p = parse(nickname);
  return p ? `${p.adjective}|${p.animal}` : nickname.trim().toLowerCase();
}

/** Spoken name of the animal, for labels ("the otter"). */
export const animalLabel = (a: AnimalId) => a;
