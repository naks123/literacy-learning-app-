import { MASTERY, STREAK, STUCK } from "../../config/learning";
import type { AttemptEvent, MasteryStatus, SessionEvent } from "./types";

const DAY = 864e5;

/** Local calendar date "YYYY-MM-DD" (not UTC, so evening play counts for the right day). */
export function localDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Distinct days with at least one session, oldest first. */
export function daysPlayed(sessions: Pick<SessionEvent, "startedAt">[]): string[] {
  return [...new Set(sessions.map((s) => localDate(s.startedAt)))].sort();
}

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
const dateOf = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(y, m - 1, d); };

/**
 * Current streak: consecutive play days ending today or on the last school day before today.
 * With skipWeekends, Saturdays and Sundays neither break nor extend a streak.
 */
export function streak(days: string[], now = Date.now(), skipWeekends: boolean = STREAK.skipWeekends): number {
  const played = new Set(days);
  const cursor = new Date(dateOf(localDate(now)));
  const step = () => cursor.setDate(cursor.getDate() - 1);
  const skip = () => { while (skipWeekends && isWeekend(cursor)) step(); };
  skip();
  // Today not played yet: the streak can still be alive from the previous day.
  if (!played.has(localDate(cursor.getTime()))) { step(); skip(); }
  let n = 0;
  while (played.has(localDate(cursor.getTime()))) { n++; step(); skip(); }
  return n;
}

/** Mastery status for one target, from its attempts (any order). See MASTERY in src/config/learning.ts. */
export function masteryOf(attempts: Pick<AttemptEvent, "at" | "correct" | "attempt" | "sessionId">[], rule: { window: number; needCorrect: number; minSessions: number } = MASTERY): MasteryStatus {
  if (!attempts.length) return "notStarted";
  const firsts = attempts.filter((a) => a.attempt === 1).sort((a, b) => a.at - b.at).slice(-rule.window);
  const correct = firsts.filter((a) => a.correct).length;
  const sessions = new Set(firsts.map((a) => a.sessionId)).size;
  return correct >= rule.needCorrect && sessions >= rule.minSessions ? "mastered" : "inProgress";
}

/** Status of every target the student has tried, keyed by target (lower case). */
export function masteryMap(attempts: AttemptEvent[], kind?: AttemptEvent["targetKind"]): Map<string, MasteryStatus> {
  const by = new Map<string, AttemptEvent[]>();
  for (const a of attempts) {
    if (kind && a.targetKind !== kind) continue;
    const k = a.target.toLowerCase();
    by.set(k, [...(by.get(k) ?? []), a]);
  }
  return new Map([...by].map(([k, list]) => [k, masteryOf(list)]));
}

/** First-try accuracy, or null with no first tries. */
export function firstTryAccuracy(attempts: Pick<AttemptEvent, "attempt" | "correct">[]): number | null {
  const f = attempts.filter((a) => a.attempt === 1);
  return f.length ? f.filter((a) => a.correct).length / f.length : null;
}

/** First-try accuracy per week (Monday start), oldest first, for the trend chart. */
export function weeklyAccuracy(attempts: AttemptEvent[], weeks = 8, now = Date.now()): { weekStart: string; accuracy: number | null; count: number }[] {
  const today = dateOf(localDate(now));
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: weeks }, (_, i) => {
    const start = new Date(monday);
    start.setDate(monday.getDate() - (weeks - 1 - i) * 7);
    const end = start.getTime() + 7 * DAY;
    const inWeek = attempts.filter((a) => a.at >= start.getTime() && a.at < end);
    return { weekStart: localDate(start.getTime()), accuracy: firstTryAccuracy(inWeek), count: inWeek.length };
  });
}

/** Why a student needs attention, or null. Rules live in STUCK (src/config/learning.ts). */
export function stuckReason(sessions: SessionEvent[], attempts: AttemptEvent[], currentLesson: number, now = Date.now()): string | null {
  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const last = sorted[sorted.length - 1];
  if (last && now - last.startedAt > STUCK.quietDays * DAY) return `No play in ${STUCK.quietDays}+ days`;
  const onLesson = sorted.filter((s) => s.lesson === currentLesson);
  if (onLesson.length >= STUCK.sessionsOnSameLesson && !onLesson.some((s) => s.completed)) return `${onLesson.length} tries at lesson ${currentLesson} without finishing`;
  const recent = new Set(sorted.slice(-STUCK.recentSessions).map((s) => s.id));
  const acc = firstTryAccuracy(attempts.filter((a) => recent.has(a.sessionId)));
  if (recent.size >= STUCK.recentSessions && acc !== null && acc < STUCK.lowAccuracy) return `First-try accuracy ${Math.round(acc * 100)}% lately`;
  return null;
}
