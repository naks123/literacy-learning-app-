import { LESSON } from "../../config/learning";

export type PlanStep = { kind: "hear" } | { kind: "trace"; letter: string } | { kind: "build"; i: number } | { kind: "heart"; i: number } | { kind: "bubbles" };

/**
 * One lesson = warm-up (listening) -> practice -> check (sentence or picture match).
 * Practice fills the slots left by LESSON.maxActivities, picking in order:
 * build a word, the first new heart word, tracing, a second heart word.
 */
export function planLesson(o: { traceLetters: string[]; buildCount: number; heartCount: number; max?: number }): PlanStep[] {
  const max = Math.max(2, o.max ?? LESSON.maxActivities);
  const candidates: PlanStep[] = [
    ...(o.buildCount > 0 ? [{ kind: "build" as const, i: 0 }] : []),
    ...(o.heartCount > 0 ? [{ kind: "heart" as const, i: 0 }] : []),
    ...(o.traceLetters.length ? [{ kind: "trace" as const, letter: o.traceLetters[0] }] : []),
    ...(o.heartCount > 1 ? [{ kind: "heart" as const, i: 1 }] : []),
  ];
  const practice = candidates.slice(0, max - 2);
  // Keep a natural order: trace, then build, then heart words.
  const order = { trace: 0, build: 1, heart: 2 } as const;
  practice.sort((a, b) => order[a.kind as keyof typeof order] - order[b.kind as keyof typeof order]);
  return [{ kind: "hear" }, ...practice, { kind: "bubbles" }];
}
