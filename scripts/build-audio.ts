/* Pre-made audio clips for Lit Labs.
 *
 *   npm run audio:build   collect every fixed utterance, make missing clips, write the manifest
 *   npm run audio:check   coverage, size, missing or placeholder phonemes (L1 to L41)
 *   tsx scripts/build-audio.ts guide   print the phoneme recording checklist (lesson order)
 *   tsx scripts/build-audio.ts sw [dist]   write dist/sw.js with the precache list (build:web runs it)
 *
 * Voice provider, chosen with AUDIO_PROVIDER (read from the environment or .env.local):
 *   (unset) or "none"  Makes nothing and calls nothing. Rewrites the manifest from the files that
 *                      already exist (including human phoneme recordings) and reports coverage.
 *   "macos"            Local and free: macOS `say` plus `afconvert` to AAC-LC in a raw ADTS stream
 *                      (.aac, mono, 22.05 kHz, AUDIO_KBPS kbps, default 32). ADTS has almost no
 *                      container overhead (an .m4a adds about 4 KB per clip, which doubled the set).
 *                      Set AUDIO_MACOS_VOICE (default "Samantha"). Good for testing, not for release.
 *   "elevenlabs"       Paid web service. Needs ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID and the
 *                      --confirm flag (the script prints the character count first and stops
 *                      without it). Optional ELEVENLABS_MODEL_ID, AUDIO_MAX_CHARS. Only curriculum
 *                      and Pip text is ever sent; never child data. Keys are never printed.
 *
 * Phonemes are human recordings: drop public/audio/phonemes/<file>.(mp3|m4a|wav) in place (see
 * docs/AUDIO_RECORDING_GUIDE.md). Until one exists, a provider may make a machine placeholder
 * (<file>.placeholder.<ext>) from the sound-only sayAs text; the manifest flags it.
 *
 * Incremental: clip names are a hash of the text plus the voice, so unchanged lines are kept.
 * Template copy lines ("Let's trace {letter}!") are never rendered once per value: only their fixed
 * pieces get clips, and the app stitches the piece and the value's clip at runtime.
 * A provider error on one line skips that line and is listed at the end (exit code 1).
 */
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  type ClipEntry, isValidClipKey, type Manifest, normalizeText, phonemeClipKey, splitSentences, templateClipTexts,
} from "../src/lib/audio/manifest";
import { CONTINUOUS, phonemeIdsIn, SOUND_PROMPT, soundOnlyText } from "../src/lib/audio/sounds";
import { PHONEME_INFO } from "../src/lib/curriculum/phonemes";

const ROOT = path.resolve(__dirname, "..");
const AUDIO = path.join(ROOT, "public", "audio");
const PHON = path.join(AUDIO, "phonemes");
const MANIFEST = path.join(AUDIO, "manifest.json");
const SIZE_LIMIT = 15 * 1024 * 1024;
const PRECACHE_LESSONS = 8; // lessons whose words and sentences go into the offline pre-cache
const CHECK_LESSONS = 41;
const RECORDING_EXT = [".mp3", ".m4a", ".aac", ".wav"];
/** Hash-named line clips made by a provider (prune removes the unused ones). */
const LINE_CLIP = /^[0-9a-f]{16}\.(mp3|m4a|aac|wav)$/;
/** Temp files from an interrupted or failed run. */
const PART_FILE = /\.part\.(mp3|m4a|aac|wav)(\.aiff)?$/;

// ---------- environment (.env.local is read but never echoed) ----------
function loadEnvLocal() {
  const f = path.join(ROOT, ".env.local");
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// ---------- utterances ----------
interface Utterance { text: string; source: string; precache: boolean }
const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")) as T;

type Json = Record<string, unknown>;
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});

/** Short connective lines the screens say that are not in src/lib/copy (keep in sync with games). */
const FIXED_FRAGMENTS = [
  "Listen!", "Listen:", "What word?", "Tap the one that says it.", "Tap every one that says it.",
  "Which picture is it?", "Look for the wiggly one!", "Hi friend! I'm Pip. Let's read together!",
  "Now you can sound it out!", "Read it to me", "Keep going, or start over?",
  // The copy lines spoken around a sound (promptWithSound): the sound itself is never in a clip.
  ...Object.values(SOUND_PROMPT),
];

export async function collectUtterances(): Promise<Utterance[]> {
  const out = new Map<string, Utterance>();
  const add = (text: string, source: string, precache = false) => {
    const t = normalizeText(text);
    if (!t || /\{\w+\}/.test(t)) return;
    const had = out.get(t);
    if (had) { had.precache ||= precache; return; }
    out.set(t, { text: t, source, precache });
  };
  // Every sentence of a multi-sentence line too, so composite lines can be stitched from parts.
  const addLine = (text: string, source: string, precache = false) => {
    add(text, source, precache);
    const parts = splitSentences(text);
    if (parts.length > 1) parts.forEach((p) => add(p, `${source} (part)`, precache));
  };

  const lessons = readJson<Json[]>("src/data/lessons.json");
  const games = readJson<Json[]>("src/data/lessonGames.json");
  const hearts = readJson<Json[]>("src/data/heartWords.json");

  // 1. Copy files: every exported string, string array, or record of string arrays.
  const copyDir = path.join(ROOT, "src", "lib", "copy");
  for (const f of fs.readdirSync(copyDir).filter((x) => /\.ts$/.test(x))) {
    const mod = (await import(path.join(copyDir, f))) as Json;
    const lines: string[] = [];
    for (const v of Object.values(mod)) {
      if (typeof v === "string" || Array.isArray(v)) lines.push(...strs(v));
      else if (v && typeof v === "object") for (const x of Object.values(v as Json)) lines.push(...strs(x));
    }
    for (const line of lines) {
      if (!/\{\w+\}/.test(line)) { addLine(line, `copy/${f}`, true); continue; }
      // A template: clips for its fixed pieces only; the value ({word}, {letter}) has its own clip.
      // Only src/lib/copy/pip.ts templates are stitched at runtime (audio.ts compileTemplates).
      templateClipTexts(line).forEach((t) => add(t, `copy/${f} (template piece)`, true));
    }
  }
  FIXED_FRAGMENTS.forEach((t) => add(t, "fragment", true));
  // Spoken sentences written straight into screens and components (until they move to copy files):
  // plain double-quoted literals that start with a capital and end with . ! or ?
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []);
  for (const f of [...walk(path.join(ROOT, "app")), ...walk(path.join(ROOT, "src", "components"))]) {
    if (/grownups|dev/.test(path.basename(f))) continue; // grown-up screens are not spoken
    for (const m of fs.readFileSync(f, "utf8").matchAll(/"([A-Z][^"\\{}$]*\s[^"\\{}$]*[.!?])"/g)) {
      addLine(m[1], path.relative(ROOT, f), true);
    }
  }

  // 2. Curriculum text, lesson by lesson. Optional fields (kidWords, intro, kidTip, readRounds)
  //    are picked up when the curriculum generator provides them.
  for (const l of lessons) {
    const n = Number(l.lessonNumber);
    const pre = n <= PRECACHE_LESSONS;
    const src = `L${n}`;
    [...strs(l.decodableWords), ...strs(l.heartWords), ...strs(l.exampleWords), ...strs(l.kidWords)].forEach((w) => add(w, src, pre));
    addLine(String(l.practiceSentence ?? ""), src, pre);
    const intro = obj(l.intro);
    addLine(String(intro.kidLine ?? ""), `${src} intro`, pre);
    strs(intro.keyword).forEach((k) => add(k, `${src} intro`, pre));
  }
  for (const g of games) {
    const n = Number(g.lessonNumber);
    const pre = n <= PRECACHE_LESSONS;
    const src = `L${n} game`;
    const a = obj(g.game1Audio);
    for (const r of (a.blendRounds as Json[] | undefined) ?? []) {
      [...strs(r.target), ...strs(r.distractors)].forEach((w) => add(w, src, pre));
      strs(r.target).forEach((w) => add(`That's ${w}!`, src, pre));
    }
    for (const r of (a.readRounds as Json[] | undefined) ?? []) [...strs(r.word), ...strs(r.choices)].forEach((w) => add(w, src, pre));
    for (const b of (obj(g.game2TraceBuild).buildWords as Json[] | undefined) ?? []) strs(b.word).forEach((w) => add(w, src, pre));
    strs(obj(g.game2TraceBuild).traceLetters).forEach((w) => add(w, src, pre));
    const b3 = obj(g.game3Bubbles);
    addLine(String(b3.sentence ?? ""), src, pre);
    [...strs(b3.tokens), ...strs(b3.distractorTokens), ...strs(b3.matches), ...strs(b3.nonMatches)].forEach((w) => add(w, src, pre));
  }
  for (const h of hearts) {
    const pre = Number(h.lessonIntroduced) <= PRECACHE_LESSONS;
    add(String(h.word ?? ""), "heart word", pre);
    addLine(String(h.practiceSentence ?? ""), "heart word", pre);
    addLine(String(h.kidTip ?? ""), "heart word", pre);
  }
  return [...out.values()];
}

// ---------- phonemes ----------
export interface PhonemeNeed { id: string; file: string; text: string; firstLesson: number; continuous: boolean }
type TableEntry = { file: string; sayAs: string; continuous?: boolean };

/**
 * The phoneme recordings a table needs, in lesson order. An entry with an empty `file` (a chunk
 * such as "/ĭz/" that has no single recording) needs no clip and is left out: it must never make
 * a "ph/" key. Two entries that share a non-empty file id are a table error and throw, because
 * one recording would silently play for both.
 */
export function planPhonemes(table: Record<string, TableEntry>, first: Map<string, number>): PhonemeNeed[] {
  const needs: PhonemeNeed[] = [];
  const byFile = new Map<string, string>();
  for (const [id, info] of Object.entries(table)) {
    const file = (info.file ?? "").trim();
    if (!file) continue;
    const had = byFile.get(file);
    if (had) throw new Error(`Phoneme table: ${had} and ${id} share the file id "${file}". Each recording needs its own id.`);
    byFile.set(file, id);
    needs.push({
      id, file, text: soundOnlyText(info.sayAs),
      firstLesson: first.get(id) ?? 999, continuous: info.continuous ?? CONTINUOUS.has(id),
    });
  }
  needs.sort((a, b) => a.firstLesson - b.firstLesson || a.file.localeCompare(b.file));
  return needs;
}

/**
 * Manifest entries for the phoneme recordings that exist: "ph/<file>" (and "ph/<file>_long"), plus
 * the sound-only text as an alias so a plain say("mmm") uses the recording. The alias is added only
 * when no other table entry (phoneme or chunk) speaks the same text.
 */
export function phonemeEntries(
  table: Record<string, TableEntry>, needs: PhonemeNeed[],
  find: (file: string) => { entry: ClipEntry } | null,
): Record<string, ClipEntry> {
  const out: Record<string, ClipEntry> = {};
  const owners = new Map<string, number>();
  Object.values(table).forEach((e) => { const t = soundOnlyText(e.sayAs); owners.set(t, (owners.get(t) ?? 0) + 1); });
  for (const p of needs) {
    const key = phonemeClipKey(p.file);
    const f = key && find(p.file);
    if (!key || !f) continue;
    out[key] = f.entry;
    if (owners.get(p.text) === 1 && p.text) out[p.text] = f.entry;
    const long = find(`${p.file}_long`);
    if (long) out[`${key}_long`] = { file: long.entry.file, ms: long.entry.ms, precache: true };
  }
  return out;
}

/** Problems in a manifest that would play the wrong sound or a missing file. Empty when fine. */
export function manifestProblems(m: Manifest, exists: (rel: string) => boolean): string[] {
  const out: string[] = [];
  for (const [k, c] of Object.entries(m.clips)) {
    if (!isValidClipKey(k)) out.push(`BAD KEY: manifest has "${k}", a phoneme key with no file id`);
    const rel = stripQuery(c.file);
    if (/^phonemes\/[._]/.test(rel) || /^phonemes\/(_long)?\.(placeholder\.)?\w+$/.test(rel)) out.push(`BAD FILE: manifest "${k}" points at ${c.file}, a phoneme file with no id`);
    else if (!exists(rel)) out.push(`MISSING FILE: manifest "${k}" points at ${c.file}`);
  }
  return out;
}

function phonemesInLessonOrder(): { needs: PhonemeNeed[]; unknown: Map<string, number> } {
  const lessons = readJson<Json[]>("src/data/lessons.json");
  const games = readJson<Json[]>("src/data/lessonGames.json");
  const first = new Map<string, number>();
  const unknown = new Map<string, number>();
  const see = (field: string, n: number) => phonemeIdsIn(field).forEach((id) => seeOne(id, n));
  const seeOne = (clean: string, n: number) => {
    const info = (PHONEME_INFO as Record<string, { file: string } | undefined>)[clean];
    if (!info) { if (!unknown.has(clean)) unknown.set(clean, n); return; }
    if (!first.has(clean) || first.get(clean)! > n) first.set(clean, n);
  };
  for (const l of lessons) {
    const n = Number(l.lessonNumber);
    see(String(l.phoneme ?? ""), n);
    strs(l.phonemeIds).forEach((p) => see(p, n));
    strs(obj(l.intro).phonemeIds).forEach((p) => see(p, n));
  }
  for (const g of games) {
    const n = Number(g.lessonNumber);
    for (const r of (obj(g.game1Audio).soundRounds as Json[] | undefined) ?? []) see(String(r.phoneme ?? ""), n);
    for (const b of (obj(g.game2TraceBuild).buildWords as Json[] | undefined) ?? []) for (const t of (b.tiles as Json[] | undefined) ?? []) see(String(t.p ?? ""), n);
  }
  return { needs: planPhonemes(PHONEME_INFO as Record<string, TableEntry>, first), unknown };
}

/** A human recording in public/audio/phonemes/, or a machine placeholder, or nothing. */
function findPhonemeFile(file: string): { rel: string; placeholder: boolean } | null {
  for (const ext of RECORDING_EXT) if (fs.existsSync(path.join(PHON, file + ext))) return { rel: `phonemes/${file}${ext}`, placeholder: false };
  for (const ext of RECORDING_EXT) if (fs.existsSync(path.join(PHON, `${file}.placeholder${ext}`))) return { rel: `phonemes/${file}.placeholder${ext}`, placeholder: true };
  return null;
}

// ---------- providers ----------
export interface Provider { id: string; ext: string; voiceKey: string; concurrency: number; make(text: string, outFile: string): Promise<void> }

function macosProvider(): Provider {
  const voice = process.env.AUDIO_MACOS_VOICE || "Samantha";
  const kbps = Number(process.env.AUDIO_KBPS) || 32;
  return {
    // The encoding is part of the voice key, so changing it re-makes every clip.
    id: "macos", ext: ".aac", voiceKey: `macos:${voice}:adts${kbps}`, concurrency: 6,
    async make(text, outFile) {
      const tmp = `${outFile}.aiff`;
      // Argument arrays, never a shell: the text cannot inject anything.
      try {
        await run("say", ["-v", voice, "-o", tmp, "--", text]);
        await run("afconvert", ["-f", "adts", "-d", "aac@22050", "-b", String(kbps * 1000), "-c", "1", tmp, outFile]);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
    },
  };
}

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d: Buffer) => { err += d.toString(); });
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} failed: ${err.trim()}`))));
  });
}

/** Run jobs with at most `n` at a time. */
async function pool<T>(items: T[], n: number, job: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await job(items[i++]);
  }));
}

function elevenLabsProvider(): Provider {
  const key = process.env.ELEVENLABS_API_KEY;
  const voice = process.env.ELEVENLABS_VOICE_ID;
  const model = process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";
  if (!key || !voice) throw new Error("AUDIO_PROVIDER=elevenlabs needs ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (in .env.local).");
  return {
    id: "elevenlabs", ext: ".mp3", voiceKey: `elevenlabs:${voice}:${model}`, concurrency: 2,
    async make(text, outFile) {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_22050_32`, {
        method: "POST",
        headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: model }),
      });
      if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}`);
      fs.writeFileSync(outFile, Buffer.from(await res.arrayBuffer()));
    },
  };
}

function chooseProvider(): Provider | null {
  const p = (process.env.AUDIO_PROVIDER || "none").toLowerCase();
  if (p === "none") return null;
  if (p === "macos") return macosProvider();
  if (p === "elevenlabs") return elevenLabsProvider();
  throw new Error(`Unknown AUDIO_PROVIDER "${p}" (use none, macos or elevenlabs).`);
}

// ---------- files ----------
const sha = (s: string | Buffer) => createHash("sha1").update(s).digest("hex");
const clipName = (text: string, voiceKey: string, ext: string) => `${sha(`${voiceKey}|${text}`).slice(0, 16)}${ext}`;
/** A version query so the service worker's cache-first rule never serves an old recording. */
const versioned = (rel: string) => `${rel}?v=${sha(fs.readFileSync(path.join(AUDIO, rel))).slice(0, 8)}`;
const stripQuery = (f: string) => f.split("?")[0];

function durationMs(file: string): number {
  const r = spawnSync("afinfo", [file], { encoding: "utf8" });
  const m = r.status === 0 ? /estimated duration:\s*([\d.]+)/.exec(r.stdout) : null;
  if (m) return Math.round(Number(m[1]) * 1000);
  // Fallback for mp3 at 32 kbps when afinfo is missing (not macOS).
  return Math.round((fs.statSync(file).size * 8) / 32);
}

function readManifest(): Manifest {
  if (!fs.existsSync(MANIFEST)) return { version: 1, clips: {} };
  try {
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8")) as Manifest;
    return m && m.version === 1 && m.clips ? m : { version: 1, clips: {} };
  } catch {
    console.warn("public/audio/manifest.json is not valid JSON; starting from an empty manifest.");
    return { version: 1, clips: {} };
  }
}

/** Sorted, so the output is deterministic. Written to a temp file and renamed (atomic). */
export function writeManifestTo(file: string, m: Manifest) {
  const clips: Record<string, ClipEntry> = {};
  for (const k of Object.keys(m.clips).sort()) clips[k] = m.clips[k];
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ version: 1, clips }, null, 1)}\n`);
  fs.renameSync(tmp, file);
}
const writeManifest = (m: Manifest) => writeManifestTo(MANIFEST, m);

// ---------- build ----------
async function build(args: string[]) {
  loadEnvLocal();
  const provider = chooseProvider();
  fs.mkdirSync(PHON, { recursive: true });
  const utterances = await collectUtterances();
  const { needs } = phonemesInLessonOrder();
  const old = readManifest();
  const next: Manifest = { version: 1, clips: {} };
  const failures: { text: string; error: string }[] = [];

  // Phonemes: recordings first, then placeholders (made only when a provider is set).
  const toMakePh = needs.filter((p) => !findPhonemeFile(p.file));
  // Lines: keep any existing clip whose file still exists (any voice), else make one.
  const toMake: Utterance[] = [];
  for (const u of utterances) {
    const had = old.clips[u.text];
    if (had && !had.file.startsWith("phonemes/") && fs.existsSync(path.join(AUDIO, stripQuery(had.file)))) {
      next.clips[u.text] = { ...had, precache: u.precache || undefined };
      continue;
    }
    // Earlier local builds used .m4a and this voice key. Recover their text mapping even
    // when the manifest was lost, without invoking a provider or regenerating the clips.
    const legacy = [...new Set([process.env.AUDIO_MACOS_VOICE || "Samantha", "Samantha"])]
      .map((voice) => clipName(u.text, `macos:${voice}`, ".m4a"))
      .find((file) => fs.existsSync(path.join(AUDIO, file)));
    if (legacy) {
      next.clips[u.text] = { file: versioned(legacy), ms: durationMs(path.join(AUDIO, legacy)), ...(u.precache ? { precache: true } : {}) };
    } else toMake.push(u);
  }

  if (provider) {
    const chars = [...toMake, ...toMakePh].reduce((n, u) => n + u.text.length, 0);
    console.log(`Provider ${provider.id}: ${toMake.length} lines and ${toMakePh.length} phoneme placeholders to make (${chars} characters).`);
    if (provider.id === "elevenlabs") {
      const max = Number(process.env.AUDIO_MAX_CHARS || Infinity);
      if (chars > max) throw new Error(`That is over AUDIO_MAX_CHARS (${max}). Nothing was sent.`);
      if (!args.includes("--confirm")) { console.log("Paid provider: re-run with --confirm to send this text. Nothing was sent."); return finish(); }
    }
    let made = 0;
    const n = Number(process.env.AUDIO_CONCURRENCY) || provider.concurrency;
    // Write to a temp name and rename, so an interrupted run never leaves a half-written clip.
    // One failure (a 429, a crash in say) skips that line, cleans up, and is reported at the end.
    const makeTo = (text: string, out: string) => makeClip(provider, text, out, failures).then((ok) => {
      if (ok && ++made % 200 === 0) console.log(`  ${made} clips made...`);
      return ok;
    });
    await pool(toMakePh, n, async (p) => { await makeTo(p.text, path.join(PHON, `${p.file}.placeholder${provider.ext}`)); });
    await pool(toMake, n, async (u) => {
      const name = clipName(u.text, provider.voiceKey, provider.ext);
      const out = path.join(AUDIO, name);
      if (!fs.existsSync(out) && !(await makeTo(u.text, out))) return;
      next.clips[u.text] = { file: name, ms: durationMs(out), ...(u.precache ? { precache: true } : {}) };
    });
    console.log(`Made ${made} clips.`);
  } else {
    console.log("No AUDIO_PROVIDER set: nothing was generated and nothing was sent anywhere.");
  }
  return finish();

  function finish() {
    // Phoneme entries (and their sound-only text, so plain say("mmm") uses the recording too).
    const ph = phonemeEntries(PHONEME_INFO as Record<string, TableEntry>, needs, (file) => {
      const f = findPhonemeFile(file);
      return f && { entry: { file: versioned(f.rel), ms: durationMs(path.join(AUDIO, f.rel)), precache: true, ...(f.placeholder ? { placeholder: true } : {}) } };
    });
    for (const [k, e] of Object.entries(ph)) if (k.startsWith("ph/") || !next.clips[k]) next.clips[k] = e;
    writeManifest(next);
    if (args.includes("--prune")) prune(next);
    report(next, utterances, needs);
    if (failures.length) {
      console.error(`\n${failures.length} clips could not be made (skipped; re-run to retry):`);
      failures.slice(0, 20).forEach((f) => console.error(`  "${f.text.slice(0, 60)}": ${f.error}`));
      process.exitCode = 1;
    }
  }
}

/** Make one clip through a temp file. Never throws: a failure is recorded and its temp files removed. */
export async function makeClip(provider: Provider, text: string, out: string, failures: { text: string; error: string }[]): Promise<boolean> {
  const ext = path.extname(out);
  const part = `${out.slice(0, -ext.length)}.part${ext}`;
  try {
    await provider.make(text, part);
    fs.renameSync(part, out);
    return true;
  } catch (e) {
    failures.push({ text, error: e instanceof Error ? e.message : String(e) });
    fs.rmSync(part, { force: true });
    fs.rmSync(`${part}.aiff`, { force: true });
    return false;
  }
}

function prune(m: Manifest) {
  const keep = new Set(Object.values(m.clips).map((c) => stripQuery(c.file)));
  let n = 0;
  for (const dir of [AUDIO, PHON]) {
    for (const f of fs.readdirSync(dir)) {
      const rel = dir === PHON ? `phonemes/${f}` : f;
      const unused = dir === AUDIO ? LINE_CLIP.test(f) && !keep.has(f) : /\.placeholder\./.test(f) && !keep.has(rel);
      if (unused || PART_FILE.test(f)) { fs.rmSync(path.join(dir, f)); n++; }
    }
  }
  console.log(`Pruned ${n} unused or temporary clips.`);
}

function totalSize(m: Manifest): number {
  const files = new Set(Object.values(m.clips).map((c) => stripQuery(c.file)));
  let bytes = 0;
  files.forEach((f) => { const p = path.join(AUDIO, f); if (fs.existsSync(p)) bytes += fs.statSync(p).size; });
  return bytes;
}

function report(m: Manifest, utterances: Utterance[], needs: PhonemeNeed[]) {
  const have = utterances.filter((u) => m.clips[u.text]).length;
  const pct = utterances.length ? ((have / utterances.length) * 100).toFixed(1) : "100.0";
  const size = totalSize(m);
  console.log(`Fixed utterances: ${have} of ${utterances.length} have a clip (${pct}%).`);
  const entry = (p: PhonemeNeed) => m.clips[phonemeClipKey(p.file) ?? ""];
  const ph = needs.filter((p) => entry(p));
  console.log(`Phonemes: ${ph.filter((p) => !entry(p).placeholder).length} recorded, ${ph.filter((p) => entry(p).placeholder).length} placeholder, ${needs.length - ph.length} missing (of ${needs.length}).`);
  console.log(`Audio size: ${(size / 1024 / 1024).toFixed(2)} MB (limit 15 MB).`);
  return { have, total: utterances.length, size };
}

// ---------- check ----------
async function check() {
  const m = readManifest();
  const utterances = await collectUtterances();
  const { needs, unknown } = phonemesInLessonOrder();
  const { size } = report(m, utterances, needs);
  let fail = false;
  for (const problem of manifestProblems(m, (rel) => fs.existsSync(path.join(AUDIO, rel)))) { console.error(problem); fail = true; }
  if (size > SIZE_LIMIT) { console.error("Audio is over the 15 MB limit."); fail = true; }
  const early = needs.filter((p) => p.firstLesson <= CHECK_LESSONS);
  const key = (p: PhonemeNeed) => phonemeClipKey(p.file) ?? "";
  const missing = early.filter((p) => !m.clips[key(p)]);
  const placeholder = early.filter((p) => m.clips[key(p)]?.placeholder);
  const fmt = (p: PhonemeNeed) => `L${p.firstLesson} ${p.id} -> phonemes/${p.file}.mp3`;
  console.log(`\nPhonemes needed by L1 to L${CHECK_LESSONS}: ${early.length}.`);
  if (missing.length) console.log(`Not recorded yet (${missing.length}):\n  ${missing.map(fmt).join("\n  ")}`);
  if (placeholder.length) console.log(`Machine placeholders, replace with recordings (${placeholder.length}):\n  ${placeholder.map(fmt).join("\n  ")}`);
  if (unknown.size) console.log(`Phoneme ids used by lessons but missing from the phoneme table (curriculum owner): ${[...unknown.entries()].map(([id, n]) => `${id} (L${n})`).join(", ")}`);
  const missingLines = utterances.filter((u) => !m.clips[u.text]).length;
  if (missingLines) console.log(`\n${missingLines} lines have no clip yet and will use device speech. Run audio:build with a provider to make them.`);
  if (fail) process.exit(1);
  console.log("\naudio:check passed (no manifest entry points at a missing file or a phoneme with no id).");
}

// ---------- recording checklist ----------
function guide() {
  const { needs } = phonemesInLessonOrder();
  console.log("| Done | First lesson | Sound | File(s) | Hold it? | Machine stand-in today (do not copy an added uh on stops) |");
  console.log("|---|---|---|---|---|---|");
  for (const p of needs) {
    const first = p.firstLesson === 999 ? "later" : `L${p.firstLesson}`;
    console.log(`| [ ] | ${first} | ${p.id} | \`${p.file}.mp3\`${p.continuous ? ` and \`${p.file}_long.mp3\`` : ""} | ${p.continuous ? "yes, about 600 ms (long: 1.2 s)" : "no, short and clipped"} | ${p.text} |`);
  }
}

// ---------- service worker precache list ----------
/** Icon fonts the app never renders (only MaterialCommunityIcons is used): shipped by
 *  @expo/vector-icons but never pre-cached, so a first install on school Wi-Fi stays light. */
export const skipPrecache = (rel: string) =>
  /^assets\/node_modules\/@expo\/vector-icons\//.test(rel) && !/\/MaterialCommunityIcons\.[^/]*$/.test(rel);

/** Remove clips from dist/audio that the manifest does not reference, so only the shipped set
 *  (what audio:check measured) is deployed. Untracked local clips never reach the server. */
function pruneDistAudio(dist: string): number {
  const dir = path.join(dist, "audio");
  const mf = path.join(dir, "manifest.json");
  if (!fs.existsSync(dir)) return 0;
  let keep = new Set<string>();
  try {
    const m = JSON.parse(fs.readFileSync(mf, "utf8")) as Manifest;
    keep = new Set(Object.values(m.clips ?? {}).map((c) => stripQuery(c.file)));
  } catch { /* no manifest: ship no clips */ }
  let n = 0;
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const rel = path.relative(dir, p).split(path.sep).join("/");
      if (e.isDirectory()) { walk(p); continue; }
      if (rel === "manifest.json" || keep.has(rel)) continue;
      fs.rmSync(p);
      n++;
    }
  };
  walk(dir);
  return n;
}

function sw(distArg?: string) {
  const dist = path.resolve(ROOT, distArg ?? "dist");
  const tpl = path.join(ROOT, "public", "sw.js");
  if (!fs.existsSync(dist)) throw new Error(`No ${dist}. Run expo export first.`);
  const pruned = pruneDistAudio(dist);
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      const rel = path.relative(dist, p).split(path.sep).join("/");
      if (e.isDirectory()) { if (rel !== "audio") walk(p); continue; }
      if (rel === "sw.js" || rel === "metadata.json" || rel.endsWith(".map") || skipPrecache(rel)) continue;
      files.push(rel);
    }
  };
  walk(dist);
  files.sort();
  // The audio manifest is part of the version: an audio-only deploy must install a new worker,
  // so the newly flagged clips are pre-cached and replaced ones are pruned.
  const mf = path.join(dist, "audio", "manifest.json");
  const audioHash = fs.existsSync(mf) ? sha(fs.readFileSync(mf)).slice(0, 8) : "none";
  const build = sha([sha(fs.readFileSync(tpl)), `audio/manifest.json:${audioHash}`, ...files.map((f) => `${f}:${sha(fs.readFileSync(path.join(dist, f))).slice(0, 8)}`)].join("\n")).slice(0, 12);
  const src = fs.readFileSync(tpl, "utf8")
    .replace('const BUILD = "dev";', `const BUILD = ${JSON.stringify(build)};`)
    .replace("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify(files)};`);
  if (!src.includes(build)) throw new Error("public/sw.js is missing the BUILD or PRECACHE placeholder.");
  fs.writeFileSync(path.join(dist, "sw.js"), src);
  console.log(`dist/sw.js: build ${build} (audio manifest ${audioHash}), ${files.length} files pre-cached; ${pruned} unreferenced clips left out of dist/audio.`);
}

// ---------- main ----------
async function main() {
  const [cmd = "build", ...rest] = process.argv.slice(2);
  if (cmd === "build") await build(rest);
  else if (cmd === "check") await check();
  else if (cmd === "guide") guide();
  else if (cmd === "sw") sw(rest[0]);
  else throw new Error(`Unknown command ${cmd}`);
}

if (require.main === module) {
  main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
