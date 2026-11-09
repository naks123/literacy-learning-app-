// Tunable learning rules. Change these after classroom feedback; the teacher view shows them.

/**
 * Mastery: a sound or word is mastered when, among its last `window` FIRST-TRY attempts,
 * at least `needCorrect` were correct AND those attempts came from at least `minSessions`
 * different sessions (so one lucky streak in a single sitting doesn't count).
 */
export const MASTERY = { window: 4, needCorrect: 3, minSessions: 2 } as const;

/** When a student is flagged "stuck" for the teacher. */
export const STUCK = {
  sessionsOnSameLesson: 3, // started this many sessions on one lesson without finishing it
  lowAccuracy: 0.6, // first-try accuracy below this over the last `recentSessions`
  recentSessions: 2,
  quietDays: 7, // no play for this many days
} as const;

/** Lesson length: max activities per session (warm-up and check count as activities). */
export const LESSON = { maxActivities: 4 } as const;

/** Streaks skip Saturday and Sunday by default, since play happens at school. */
export const STREAK = { skipWeekends: true } as const;
