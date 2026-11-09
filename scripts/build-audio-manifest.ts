// Builds data/audio/manifest.json (every line Pip can say) and data/audio/rendered.json
// (the lines that already have an audio file in public/audio/). Run: npm run audio:manifest
//
// Kinds:
//   line     fixed UI phrases from src/content/lines.ts (rendered with ElevenLabs)
//   cue      mouth cues for letter sounds ("Lips pop!")         (rendered)
//   word     curriculum words                                   (rendered)
//   sentence curriculum sentences                               (rendered)
//   phoneme  isolated sounds like /m/: RECORDED BY A PERSON ONLY, never TTS (TTS adds "uh")

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_FIXED_LINES } from "../src/content/lines";
import { clipId, clipKey } from "../src/lib/audio/clipKey";
import { phonemeText } from "../src/lib/audio/phonemeText";
import { GAMES, HEART_WORDS, LESSONS } from "../src/lib/curriculum/data";
import { DEFAULT_PHONEMES, LONG_VOWEL, PHONEME_INFO } from "../src/lib/curriculum/phonemes";

export type Kind = "line" | "cue" | "word" | "sentence" | "phoneme";
export interface Entry { id: string; kind: Kind; text: string; file: string; firstLesson: number; status: "rendered" | "missing" | "recorded" | "needs-recording"; phoneme?: string }

const ROOT = join(__dirname, "..");
const PUBLIC = join(ROOT, "public", "audio");

export function buildManifest(): Entry[] {
  const byKey = new Map<string, Entry>();
  const add = (kind: Kind, text: string, lesson: number, phoneme?: string) => {
    const t = text.trim();
    if (!t) return;
    const key = clipKey(t);
    const have = byKey.get(key);
    if (have) { have.firstLesson = Math.min(have.firstLesson, lesson); return; }
    const info = phoneme ? PHONEME_INFO[phoneme] : undefined;
    const file = kind === "phoneme" ? `phonemes/${info?.file ?? clipId("ph", t)}.mp3` : `${clipId(kind, t)}.mp3`;
    const exists = existsSync(join(PUBLIC, file));
    byKey.set(key, { id: file.replace(/\.mp3$/, ""), kind, text: t, file, firstLesson: lesson, phoneme,
      status: kind === "phoneme" ? (exists ? "recorded" : "needs-recording") : exists ? "rendered" : "missing" });
  };

  // Sounds first, so a phoneme stand-in never gets claimed as a "word".
  for (const l of LESSONS) if (l.phoneme) for (const p of l.phoneme.split(/[,;]| or /).map((x) => x.replace(/\s*\([^)]*\)/g, "").trim()).filter((x) => /^\/[^/\s+]+\/$/.test(x))) add("phoneme", phonemeText(p), l.lessonNumber, p.replace(/\s*\([^)]*\)/g, ""));
  for (const p of [...Object.values(DEFAULT_PHONEMES), ...Object.values(LONG_VOWEL)]) add("phoneme", phonemeText(p), 999, p);
  for (const [p, info] of Object.entries(PHONEME_INFO)) { add("phoneme", info.sayAs, 999, p); add("cue", info.mouthCue, 0); }

  for (const line of ALL_FIXED_LINES) add("line", line, 0);

  for (const l of LESSONS) {
    const n = l.lessonNumber;
    for (const w of [...l.decodableWords, ...l.exampleWords, ...l.heartWords]) add("word", w, n);
    add("sentence", l.practiceSentence, n);
  }
  for (const g of GAMES) {
    const n = g.lessonNumber;
    for (const r of g.game1Audio.blendRounds) for (const w of [r.target, ...r.distractors]) add("word", w, n);
    for (const b of g.game2TraceBuild.buildWords) add("word", b.word, n);
    const b3 = g.game3Bubbles;
    if (b3.kind === "sentence") { add("sentence", b3.sentence, n); for (const t of [...b3.tokens, ...b3.distractorTokens]) add("word", t, n); }
    else for (const w of [...b3.matches, ...b3.nonMatches]) add("word", w, n);
  }
  for (const h of HEART_WORDS) { add("word", h.word, h.lessonIntroduced); add("sentence", h.practiceSentence, h.lessonIntroduced); }

  return [...byKey.values()].sort((a, b) => a.firstLesson - b.firstLesson || a.kind.localeCompare(b.kind) || a.text.localeCompare(b.text));
}

export function writeManifest(entries: Entry[]) {
  mkdirSync(join(ROOT, "data", "audio"), { recursive: true });
  writeFileSync(join(ROOT, "data", "audio", "manifest.json"), JSON.stringify(entries, null, 1) + "\n");
  const rendered: Record<string, string> = {};
  for (const e of entries) if (e.status === "rendered" || e.status === "recorded") rendered[clipKey(e.text)] = e.file;
  writeFileSync(join(ROOT, "data", "audio", "rendered.json"), JSON.stringify(rendered, null, 1) + "\n");
}

export function report(entries: Entry[]) {
  const count = (k: Kind, st?: Entry["status"]) => entries.filter((e) => e.kind === k && (!st || e.status === st)).length;
  const chars = entries.filter((e) => e.kind !== "phoneme" && e.status === "missing").reduce((n, e) => n + e.text.length, 0);
  console.log(`Audio manifest: ${entries.length} lines`);
  for (const k of ["line", "cue", "word", "sentence"] as Kind[]) console.log(`  ${k.padEnd(9)} ${count(k, "rendered")}/${count(k)} rendered`);
  console.log(`  phoneme   ${count("phoneme", "recorded")}/${count("phoneme")} recorded (record these by hand; see docs/AUDIO_RECORDING_GUIDE.md)`);
  console.log(`  ${chars} characters still to render with ElevenLabs`);
  const first = entries.filter((e) => e.kind === "phoneme" && e.status === "needs-recording" && e.firstLesson <= 8).map((e) => `${e.phoneme} -> public/audio/${e.file}`);
  if (first.length) console.log(`  Record first (lessons 1 to 8):\n    ${first.join("\n    ")}`);
}

if (require.main === module) {
  const entries = buildManifest();
  writeManifest(entries);
  report(entries);
}
