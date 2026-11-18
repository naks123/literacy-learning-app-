// Mastery and stars (plan WS5 item 10). Pure.
//
// Only first-try answers on this lesson's NEW content count. Review warm-ups and tracing (a motor
// skill) are recorded for grown-ups but never decide whether a child moves on.

export type Stars = 1 | 2 | 3;

export const MASTERY_PCT = 80;

/** One scored answer in a lesson run. */
export interface ScoredAnswer { firstTry: boolean; isNew: boolean }

/** First-try percentage over new-content answers. 100 when there were none (nothing to hold a child back on). */
export function firstTryPct(answers: readonly ScoredAnswer[]): number {
  const fresh = answers.filter((a) => a.isNew);
  if (!fresh.length) return 100;
  return Math.round((fresh.filter((a) => a.firstTry).length / fresh.length) * 100);
}

/** 3 stars at 90% or more, 2 at 70% or more, otherwise 1. Never 0. */
export function starsFor(pct: number): Stars {
  if (pct >= 90) return 3;
  if (pct >= 70) return 2;
  return 1;
}

export interface LessonOutcome {
  pct: number;
  stars: Stars;
  /** Move on to the next lesson. */
  advance: boolean;
  /** Advanced without reaching mastery (second try): grown-ups see a flag, missed items go to review. */
  flagged: boolean;
}

/**
 * Advance at 80% or more, or on the second (or later) attempt so a child is never trapped.
 * `attempt` is 1 for the first finished run of this lesson.
 */
export function lessonOutcome(pct: number, attempt: number): LessonOutcome {
  const mastered = pct >= MASTERY_PCT;
  const advance = mastered || attempt >= 2;
  return { pct, stars: starsFor(pct), advance, flagged: advance && !mastered };
}
