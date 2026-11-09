import { PHONEME_INFO } from "../curriculum/phonemes";

/** Spoken stand-in for a phoneme like "/sh/" (used until a recorded clip exists). */
export function phonemeText(p: string): string {
  const clean = p.replace(/\s*\([^)]*\)/g, "").trim();
  return PHONEME_INFO[clean]?.sayAs ?? clean.replace(/\//g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}
