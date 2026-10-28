import lessonsJson from "../../data/lessons.json";
import gamesJson from "../../data/lessonGames.json";
import heartJson from "../../data/heartWords.json";
import picturesJson from "../../data/pictures.json";
import type { HeartWord, LessonGame, UFLILesson } from "../../types/curriculum";

export const LESSONS = lessonsJson as UFLILesson[];
export const GAMES = gamesJson as LessonGame[];
export const HEART_WORDS = heartJson as HeartWord[];
export const PICTURES = picturesJson as Record<string, string>;

export const lesson = (n: number) => LESSONS[Math.min(Math.max(n, 1), 128) - 1];
export const game = (n: number) => GAMES[Math.min(Math.max(n, 1), 128) - 1];
export const picture = (w: string) => PICTURES[w.toLowerCase().replace(/[^a-z]/g, "")];
export const heartWordsFor = (n: number) => HEART_WORDS.filter((h) => h.lessonIntroduced === n);
export const cleanWord = (w: string) => w.toLowerCase().replace(/[^a-z']/g, "");

/** Kid-free, grown-up sentence describing what the lesson teaches. */
export function lessonBlurb(n: number): string {
  const l = lesson(n);
  if (l.targetGraphemes.length) {
    const ex = l.decodableWords[0] ?? l.exampleWords[0] ?? "";
    return `Learning ${l.targetGraphemes.join(", ")} (${l.phoneme})${ex ? `, like in "${ex}"` : ""}.`;
  }
  return `Practicing ${l.concept.toLowerCase()} in the ${l.unitName} unit.`;
}
