// Which words the kid UI shows as pictures, so we can prove each one has cut-paper art.
// Pure: takes the generated curriculum data, returns the required word set (lower case).
import type { LessonGame, UFLILesson } from "../types/curriculum";
import { STATIONS } from "../lib/progression/placement";

const clean = (w: string) => w.toLowerCase().replace(/[^a-z]/g, "");

export interface CoverageInput {
  lessons: UFLILesson[];
  games: LessonGame[];
  pictures: Record<string, string>;
  /** inclusive lesson range */
  from?: number;
  to?: number;
}

/**
 * Words that are pictured somewhere in lessons `from..to` (default 1..20), using the same rules
 * the screens use: blend rounds whose options are ALL pictured, pictureTap words, intro examples
 * with pictures, decodable words with pictures. Plus the placement word stations that sit inside
 * that range (their options render as pictures).
 */
export function requiredPictureWords({ lessons, games, pictures, from = 1, to = 20 }: CoverageInput): string[] {
  const has = (w: string) => !!pictures[clean(w)];
  const out = new Set<string>();
  const add = (w: string) => { const c = clean(w); if (c) out.add(c); };
  for (const g of games) {
    if (g.lessonNumber < from || g.lessonNumber > to) continue;
    for (const r of g.game1Audio.blendRounds) {
      const opts = [r.target, ...r.distractors];
      if (opts.every(has)) opts.forEach(add);
    }
    const b = g.game3Bubbles;
    if (b.kind === "pictureTap") [...b.matches, ...b.nonMatches].filter(has).forEach(add);
  }
  for (const l of lessons) {
    if (l.lessonNumber < from || l.lessonNumber > to) continue;
    [...l.exampleWords, ...l.decodableWords].filter(has).forEach(add);
  }
  for (const st of STATIONS) {
    if (st.placesAt > to) continue;
    for (const it of st.items) if (it.kind === "word") it.options.filter(has).forEach(add);
  }
  return [...out].sort();
}

export function coverageReport(required: string[], hasArt: (w: string) => boolean) {
  const missing = required.filter((w) => !hasArt(w));
  const pct = required.length ? Math.round(((required.length - missing.length) / required.length) * 1000) / 10 : 100;
  return { total: required.length, covered: required.length - missing.length, missing, pct };
}
