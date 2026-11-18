// Clip manifest: which lines and phonemes have a pre-made audio file.
// Written by scripts/build-audio.ts to public/audio/manifest.json and fetched at runtime.
// Pure code (no platform calls) so the build script and the tests share it.

export interface ClipEntry {
  /** Path under public/audio/, for example "3f2a9c1b0d4e5f67.m4a" or "phonemes/m.mp3". */
  file: string;
  /** Length in milliseconds (0 when unknown). */
  ms: number;
  /** Made by a machine voice as a stand-in for a human recording (phonemes only). */
  placeholder?: boolean;
  /** The service worker fetches this clip on install so it works offline from the first visit. */
  precache?: boolean;
}

export interface Manifest {
  version: 1;
  /** Keys are normalized text (see normalizeText) or clip keys such as "ph/a_short". */
  clips: Record<string, ClipEntry>;
}

export const EMPTY_MANIFEST: Manifest = { version: 1, clips: {} };

/** Trim and collapse whitespace. Case and punctuation are kept: they change how a line sounds. */
export function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * The clip key for a phoneme audio file id, for example "a_short" gives "ph/a_short".
 * An empty file id (a chunk with no single recording) has no clip key: it gives undefined,
 * so it can never collide with another chunk on "ph/".
 */
export function phonemeClipKey(file: string): string | undefined {
  const f = file.trim();
  return f ? `ph/${f}` : undefined;
}

/** The stretched (held longer) recording of a continuous phoneme, used for blending. */
export function stretchClipKey(file: string): string | undefined {
  const k = phonemeClipKey(file);
  return k && `${k}_long`;
}

/** False for a phoneme key with no file id ("ph/", "ph/_long", "ph/ "), which must never be used. */
export function isValidClipKey(key: string): boolean {
  if (!key.startsWith("ph/")) return !!key.trim();
  const id = key.slice(3).replace(/_long$/, "");
  return !!id.trim() && !id.startsWith(".") && !id.startsWith("_");
}

/** Split a line into sentences, keeping each one's end mark. "Yes! That is cat!" gives two parts. */
export function splitSentences(text: string): string[] {
  return normalizeText(text).split(/(?<=[.!?])\s+/).filter(Boolean);
}

export function parseManifest(json: unknown): Manifest {
  const m = json as Partial<Manifest> | null;
  if (!m || m.version !== 1 || typeof m.clips !== "object" || !m.clips) return EMPTY_MANIFEST;
  return { version: 1, clips: m.clips };
}

export interface ResolveInput { text: string; clip?: string; stretch?: boolean }

// ---------- template lines ----------
// Copy lines with a {var} ("Let's trace {letter}!") are not pre-rendered once per value. The build
// makes a clip for each fixed piece ("Let's trace"), and at runtime the line is stitched from that
// piece plus the value's own clip (the word or letter). One clip per template instead of hundreds.

/** One sentence of a template line that contains a {var}. */
export interface Template { re: RegExp; pieces: string[] }

const VAR = /\{\w+\}/g;
/** A piece made only of punctuation and spaces is not spoken (and gets no clip). */
const spoken = (piece: string) => /[\p{L}\p{N}]/u.test(piece);

/**
 * The texts a template line needs clips for: every fixed sentence, and the fixed pieces around
 * each {var}. "Wow! What a great {letter}!" gives ["Wow!", "What a great"].
 */
export function templateClipTexts(line: string): string[] {
  const out: string[] = [];
  for (const s of splitSentences(line)) {
    if (!/\{\w+\}/.test(s)) { out.push(s); continue; }
    s.split(VAR).map(normalizeText).filter(spoken).forEach((p) => out.push(p));
  }
  return out;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matchers for every sentence with a {var} in these copy lines (for resolveClips). */
export function compileTemplates(lines: readonly string[]): Template[] {
  const out: Template[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    for (const s of splitSentences(line)) {
      if (!/\{\w+\}/.test(s) || seen.has(s)) continue;
      seen.add(s);
      const parts = s.split(VAR);
      const re = new RegExp(`^${parts.map(escapeRe).join("(.+?)")}$`, "u");
      out.push({ re, pieces: parts.map(normalizeText) });
    }
  }
  return out;
}

/** A sentence made from a template: fixed-piece clips and value clips in order, or null. */
function fromTemplate(clips: Manifest["clips"], sentence: string, templates: readonly Template[]): ClipEntry[] | null {
  for (const t of templates) {
    const m = t.re.exec(sentence);
    if (!m) continue;
    const out: ClipEntry[] = [];
    let ok = true;
    t.pieces.forEach((piece, i) => {
      if (!ok) return;
      if (spoken(piece)) { const c = clips[piece]; if (c) out.push(c); else ok = false; }
      const value = m[i + 1] === undefined ? undefined : normalizeText(m[i + 1]);
      if (value !== undefined && ok) { const c = value && lookup(clips, value); if (c) out.push(c); else ok = false; }
    });
    if (ok && out.length) return out;
  }
  return null;
}

/**
 * The clips that should play for one queue item, or null when device speech must be used.
 * Order: the item's own clip key (its stretched form first when asked), then the whole text,
 * then the text cut into runs of sentences that each have a clip (only when every part does).
 * A sentence made from a template line is stitched from its pieces and its value.
 */
export function resolveClips(manifest: Manifest, item: ResolveInput, templates: readonly Template[] = []): ClipEntry[] | null {
  const { clips } = manifest;
  if (item.clip && isValidClipKey(item.clip)) {
    const keys = item.stretch && item.clip.startsWith("ph/") ? [`${item.clip}_long`, item.clip] : [item.clip];
    for (const k of keys) if (clips[k]) return [clips[k]];
  }
  const text = normalizeText(item.text);
  if (!text) return null;
  const whole = lookup(clips, text);
  if (whole) return [whole];
  const parts = splitSentences(text);
  if (parts.length < 2) return templates.length ? fromTemplate(clips, text, templates) : null;
  // Greedy: at each point take the longest run of sentences that has its own clip.
  const out: ClipEntry[] = [];
  for (let i = 0; i < parts.length; ) {
    let hit: ClipEntry | undefined;
    let j = parts.length;
    for (; j > i; j--) if ((hit = lookup(clips, parts.slice(i, j).join(" ")))) break;
    if (hit) { out.push(hit); i = j; continue; }
    const t = templates.length ? fromTemplate(clips, parts[i], templates) : null;
    if (!t) return null;
    out.push(...t);
    i += 1;
  }
  return out;
}

/** Exact text first; a lone word or sound may also match without its final period ("cat." and "cat"). */
function lookup(clips: Manifest["clips"], text: string): ClipEntry | undefined {
  return clips[text] ?? (/^[^\s.!?]+\.$/.test(text) ? clips[text.slice(0, -1)] : undefined);
}
