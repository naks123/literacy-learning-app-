import type { Tile } from "../../types/curriculum";
import { DEFAULT_PHONEMES, LONG_VOWEL } from "./phonemes";

// Known multi-letter graphemes, longest first (Section 5.3).
export const MULTI_GRAPHEMES = [
  "augh", "eigh", "ough", "aigh", "ture", "tion", "sion",
  "tch", "dge", "igh", "air", "are", "ear", "eir", "ere", "our", "oul", "ore", "ild", "old", "ind", "olt", "ost",
  "ck", "sh", "th", "ch", "wh", "ph", "ng", "nk", "qu", "kn", "wr", "mb", "gn",
  "ai", "ay", "ee", "ea", "ey", "oa", "ow", "oe", "ie", "oo", "ew", "ui", "ue", "au", "aw", "oi", "oy", "ou",
  "ar", "or", "er", "ir", "ur", "ll", "ss", "ff", "zz", "le", "ei", "eu",
].sort((a, b) => b.length - a.length);

const VOWELS = "aeiou";
export const VCE = ["a_e", "e_e", "i_e", "o_e", "u_e"];

export interface SegmentOptions {
  /** graphemes taught so far; undefined = everything taught */
  taught?: Set<string>;
  /** lesson target grapheme → phoneme, wins over defaults */
  targetPhonemes?: Record<string, string>;
  overrides?: Record<string, Tile[]>;
}

const isTaught = (g: string, o: SegmentOptions) => !o.taught || o.taught.has(g);

/** Split a word into grapheme tiles. Case of the original word is preserved in `g`. */
export function segment(word: string, o: SegmentOptions = {}): Tile[] {
  const lower = word.toLowerCase();
  if (o.overrides?.[lower]) return o.overrides[lower].map((t) => ({ ...t }));
  const phon = (g: string) => o.targetPhonemes?.[g] ?? DEFAULT_PHONEMES[g] ?? `/${g}/`;

  const tiles: Tile[] = [];
  let i = 0;
  while (i < lower.length) {
    let match = lower[i];
    for (const g of MULTI_GRAPHEMES) {
      if (g === "le" && i + 2 !== lower.length) continue; // consonant-le is a word ending ("table", never "glen")
      if ((g === "kn" || g === "wr") && i !== 0) continue; // only at the start: knot, wrap (never dar|kn|ess)
      if (g === "mb" && i + 2 !== lower.length) continue; // only at the end: lamb, thumb
      if (g === "gn" && i !== 0 && i + 2 !== lower.length) continue; // gnat, sign
      if (lower.startsWith(g, i) && isTaught(g, o)) { match = g; break; }
    }
    tiles.push({ g: word.slice(i, i + match.length), p: phon(match) });
    i += match.length;
  }

  // VCe: vowel, one consonant tile, final e (word end). Link vowel and e.
  const n = tiles.length;
  if (n >= 3) {
    const last = tiles[n - 1].g.toLowerCase();
    const cons = tiles[n - 2].g.toLowerCase();
    const vow = tiles[n - 3].g.toLowerCase();
    const vce = `${vow}_e`;
    if (last === "e" && VOWELS.includes(vow) && vow.length === 1 && !VOWELS.includes(cons[0]) && isTaught(vce, o)) {
      tiles[n - 3] = { ...tiles[n - 3], p: o.targetPhonemes?.[vce] ?? LONG_VOWEL[vow], linkId: 1 };
      tiles[n - 1] = { ...tiles[n - 1], p: "", linkId: 1 };
      if ((cons === "c" && isTaught("_ce", o)) || (cons === "g" && isTaught("_ge", o))) {
        tiles[n - 2] = { ...tiles[n - 2], p: cons === "c" ? "/s/" : "/j/" };
      }
    }
  }
  return tiles;
}

const PREFIXES = ["dis", "mis", "non", "pre", "re", "un", "bi", "tri", "uni"];
const SUFFIXES = ["ness", "less", "ment", "able", "ible", "ful", "ing", "est", "ed", "er", "es", "ly", "s"];

/** Split a word into morphemes (prefix|base|suffix) for the Prefix/Suffix Forge. */
export function morphemes(word: string): string[] {
  let w = word.toLowerCase();
  const pre: string[] = [];
  const suf: string[] = [];
  for (const p of PREFIXES) {
    if (w.startsWith(p) && w.length - p.length >= 3) { pre.push(p); w = w.slice(p.length); break; }
  }
  for (const s of SUFFIXES) {
    if (w.endsWith(s) && w.length - s.length >= 3 && !(s === "s" && w.endsWith("ss"))) {
      suf.unshift(s); w = w.slice(0, -s.length); break;
    }
  }
  return [...pre, w, ...suf];
}
