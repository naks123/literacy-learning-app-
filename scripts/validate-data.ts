/* Checks generated curriculum data (Section 5.7). Run: npm run data:validate */
import lessons from "../src/data/lessons.json";
import avatars from "../src/data/avatars.json";
import heartWords from "../src/data/heartWords.json";
import gamesJson from "../src/data/lessonGames.json";
import lengthJson from "../data/overrides/lesson-length.json";
import picturesJson from "../src/data/pictures.json";
import denyJson from "../data/overrides/denylist.json";
import soundsJson from "../data/overrides/lesson-sounds.json";
import synonymsJson from "../data/overrides/picture-synonyms.json";
import sentencesJson from "../data/overrides/sentences.json";
import kidWordsJson from "../data/overrides/kid-words.json";
import type { HeartWord, LessonGame, UFLILesson } from "../src/types/curriculum";
import { type LessonSoundOverride, SoundBook, checkCurriculum, lessonSounds } from "./curriculum-rules";
const games = gamesJson as LessonGame[];

const errors: string[] = [];
const fail = (m: string) => errors.push(m);

if (lessons.length !== 128) fail(`expected 128 lessons, got ${lessons.length}`);
lessons.forEach((l, i) => {
  if (l.lessonNumber !== i + 1) fail(`lesson gap at index ${i}`);
  const tier = avatars.find((a) => l.lessonNumber >= a.startingLesson && l.lessonNumber <= a.endingLesson);
  if (tier?.level !== l.avatarLevel) fail(`lesson ${l.lessonNumber} avatarLevel ${l.avatarLevel} != tier ${tier?.level}`);
});
if (avatars.length !== 9) fail("expected 9 tiers");
avatars.forEach((a, i) => { if (i && a.requiredXP <= avatars[i - 1].requiredXP) fail(`tier ${a.level} XP not ascending`); });
for (const h of heartWords) {
  if (!lessons.some((l) => l.lessonNumber === h.lessonIntroduced)) fail(`${h.wordId} bad lesson`);
  if (!h.heartSpans.length) fail(`${h.wordId} has no heart span`);
}
const cap = { soundRounds: 2, blendRounds: 1, traceLetters: 1, buildWords: 1, heartWords: 2, readRounds: 2, ...(lengthJson as Partial<Record<string, number>>) };
for (const g of games) {
  const a = g.game1Audio, t = g.game2TraceBuild;
  // lessons without sound rounds fill Hear It with blend rounds (up to 2)
  const blendCap = a.soundRounds.length ? cap.blendRounds : Math.min(2, cap.blendRounds + cap.soundRounds);
  if (a.soundRounds.length > cap.soundRounds || a.blendRounds.length > blendCap) fail(`L${g.lessonNumber} Hear It over cap`);
  if ((a.readRounds?.length ?? 0) > cap.readRounds) fail(`L${g.lessonNumber} Read It over cap`);
  if (t.traceLetters.length > cap.traceLetters || t.buildWords.length > cap.buildWords) fail(`L${g.lessonNumber} trace/build over cap`);
  if (new Set(a.soundRounds.map((r) => r.correct)).size !== a.soundRounds.length) fail(`L${g.lessonNumber} repeated sound round`);
  for (const r of g.game1Audio.soundRounds) if (new Set([r.correct, ...r.distractors]).size !== r.distractors.length + 1) fail(`L${g.lessonNumber} duplicate sound options`);
  for (const r of g.game1Audio.blendRounds) if (new Set([r.target.toLowerCase(), ...r.distractors]).size !== r.distractors.length + 1) fail(`L${g.lessonNumber} duplicate blend options`);
  for (const b of g.game2TraceBuild.buildWords) {
    if (b.tiles.map((t) => t.g).join("") !== b.word) fail(`L${g.lessonNumber} tiles don't spell ${b.word}`);
    const pool = [...b.tilePool];
    for (const t of b.tiles) {
      const i = pool.indexOf(t.g.toLowerCase());
      if (i < 0) { fail(`L${g.lessonNumber} pool can't spell ${b.word}`); break; }
      pool.splice(i, 1);
    }
  }
  if (g.game3Bubbles.kind === "sentence" && g.game3Bubbles.tokens.join(" ") !== g.game3Bubbles.sentence.replace(/\s+/g, " ").trim()) fail(`L${g.lessonNumber} sentence round-trip`);
}
// content rules shared with the generator and tests (scripts/curriculum-rules.ts)
const soundOv = soundsJson as unknown as Record<string, LessonSoundOverride>;
const ls = lessons as UFLILesson[];
errors.push(...checkCurriculum({
  lessons: ls, games, heartWords: heartWords as HeartWord[], pictures: picturesJson as Record<string, string>,
  denylist: denyJson, sounds: new SoundBook(ls.map((l) => lessonSounds(l, soundOv[String(l.lessonNumber)]))),
  synonyms: synonymsJson.pairs, heartCap: cap.heartWords,
  sentenceAllow: Object.fromEntries(Object.entries(sentencesJson as Record<string, { allow?: string[] }>)
    .filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [Number(k), v.allow ?? []])),
  kidExclude: Object.keys(kidWordsJson.exclude),
}));
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("data OK");
