// Review warm-up: a due item from an earlier finished lesson, shown as the matching game.
// g: is a sound round, w: a blend (pictures when every option has one), h: a heart word check
// (no teaching step). Review answers move items through the boxes but never decide mastery.

import type { ReviewRound } from "../../lib/progression/lessonPlan";
import { BlendRoundGame, SoundRoundGame } from "./HearIt";
import { HeartCheckGame } from "./HeartCheck";
import type { GameProps } from "./shared";

export function ReviewGame({ review, seed, currentLesson, color, ...game }: GameProps & { review: ReviewRound; seed: string; currentLesson: number; color: string }) {
  if (review.kind === "sound") return <SoundRoundGame {...game} round={review.round} seed={seed} />;
  if (review.kind === "blend") return <BlendRoundGame {...game} round={review.round} phonemes={review.phonemes} seed={seed} />;
  return <HeartCheckGame {...game} hw={review.hw} choices={review.choices} teach={false} currentLesson={currentLesson} color={color} seed={seed} />;
}
