import avatars from "../../data/avatars.json";
import type { AvatarTier } from "../../types/curriculum";

// Tier is gated by lesson, not XP (Section 6.2). XP is grown-up-facing only.
export const TIERS = avatars as AvatarTier[];
export const GRADUATION_XP = 25000;

export function tierForLesson(lesson: number): AvatarTier {
  const n = Math.min(Math.max(lesson, 1), 128);
  return TIERS.find((t) => n >= t.startingLesson && n <= t.endingLesson)!;
}

const nextXP = (t: AvatarTier) => TIERS.find((x) => x.level === t.level + 1)?.requiredXP ?? GRADUATION_XP;

/** XP awarded for finishing a lesson; the last lesson of a tier gets the remainder. */
export function xpForLesson(lesson: number): number {
  const t = tierForLesson(lesson);
  const span = nextXP(t) - t.requiredXP;
  const per = Math.floor(span / t.lessonCount);
  return lesson === t.endingLesson ? span - per * (t.lessonCount - 1) : per;
}

/** Total XP for a child whose next lesson to play is `lesson` (all earlier lessons done or skipped). */
export function xpAtLessonStart(lesson: number): number {
  if (lesson > 128) return GRADUATION_XP;
  const t = tierForLesson(lesson);
  let xp = t.requiredXP;
  for (let l = t.startingLesson; l < lesson; l++) xp += xpForLesson(l);
  return xp;
}

/** True when finishing this lesson completes a tier (triggers Level-Up). */
export const completesTier = (lesson: number) => tierForLesson(lesson).endingLesson === lesson;
