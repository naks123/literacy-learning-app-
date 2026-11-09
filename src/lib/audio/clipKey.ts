/** Normalized lookup key for a spoken line, shared by the app and the audio scripts. */
export const clipKey = (text: string) => text.toLowerCase().replace(/[.!?,:;"“”]+/g, "").replace(/\s+/g, " ").trim();

/** Stable file id for a line: kind + readable slug + short hash (so "Yes!" and "yes" never collide in odd ways). */
export function clipId(kind: string, text: string): string {
  const key = clipKey(text);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const slug = key.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "x";
  return `${kind}-${slug}-${(h >>> 0).toString(36)}`;
}
