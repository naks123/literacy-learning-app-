// Renders Pip's lines to MP3 files with ElevenLabs (high-quality neural voice, files cached in
// public/audio/ so the app never calls ElevenLabs at runtime and works offline).
//
//   npm run audio:render -- --dry-run          show what would be rendered and the character cost
//   npm run audio:render -- --max-lesson 20    only lines needed through lesson 20 (UI lines always included)
//   npm run audio:render -- --limit 5000       stop after about 5000 characters (stay inside a plan's quota)
//
// Needs ELEVENLABS_API_KEY in .env. Optional: ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL.
// Isolated letter sounds (phonemes) are NEVER rendered: TTS adds an "uh" ("buh"). Record those.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildManifest, report, writeManifest, type Entry } from "./build-audio-manifest";

const ROOT = join(__dirname, "..");
const env: Record<string, string> = { ...process.env } as Record<string, string>;
if (existsSync(join(ROOT, ".env"))) {
  for (const line of readFileSync(join(ROOT, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const DRY = process.argv.includes("--dry-run");
const MAX_LESSON = Number(arg("max-lesson") ?? 999);
const LIMIT = Number(arg("limit") ?? Infinity);
const KEY = env.ELEVENLABS_API_KEY;
// Default: a premade ElevenLabs voice. Pick a warm, friendly one in the Voice Library and set ELEVENLABS_VOICE_ID.
const VOICE = env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
const MODEL = env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
// Warm, upbeat, a little slower than normal speech for 4 to 7 year olds.
const VOICE_SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 0.9 };

async function tts(text: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": KEY!, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: MODEL, voice_settings: VOICE_SETTINGS }),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const body = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) { await new Promise((r) => setTimeout(r, 1500 * attempt)); continue; }
    throw new Error(`ElevenLabs ${res.status}: ${body.slice(0, 300)}`);
  }
}

async function main() {
  const entries = buildManifest();
  const todo: Entry[] = [];
  let chars = 0;
  for (const e of entries) {
    if (e.kind === "phoneme" || e.status !== "missing") continue;
    if (e.kind !== "line" && e.kind !== "cue" && e.firstLesson > MAX_LESSON) continue;
    if (chars + e.text.length > LIMIT) break;
    todo.push(e);
    chars += e.text.length;
  }
  console.log(`${todo.length} lines to render, ${chars} characters (voice ${VOICE}, model ${MODEL}).`);
  if (DRY) { report(entries); return; }
  if (!KEY) { console.error("Missing ELEVENLABS_API_KEY in .env (see README, Audio)."); process.exit(1); }

  let done = 0;
  const queue = [...todo];
  const worker = async () => {
    for (let e = queue.shift(); e; e = queue.shift()) {
      const out = join(ROOT, "public", "audio", e.file);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, await tts(e.text));
      done++;
      if (done % 25 === 0 || done === todo.length) console.log(`  ${done}/${todo.length}`);
    }
  };
  try {
    await Promise.all([worker(), worker()]); // ElevenLabs allows a couple of requests at once on most plans
  } finally {
    const after = buildManifest(); // re-check files on disk, even after an error
    writeManifest(after);
    report(after);
  }
}

void main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
