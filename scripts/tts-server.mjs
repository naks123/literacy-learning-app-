// Local speech helper for demos on a Mac (dev only, no dependencies).
// GET /tts?text=...&slow=1 → WAV audio made by macOS `say`. The web app plays it through the
// normal audio path when the browser's own speech engine fails to start (see src/lib/audio/audio.ts).
// Run: npm run tts (or npm run demo for this plus the web app). Voice: TTS_VOICE=Samantha.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.TTS_PORT || 8082);
const VOICE = process.env.TTS_VOICE || "Samantha";
const CACHE = join(tmpdir(), "litlabs-tts");
mkdirSync(CACHE, { recursive: true });

function render(text, slow, kid) {
  const rate = slow ? "150" : "180";
  // [[pbas]] raises the base pitch so Pip sounds brighter and more playful.
  const said = kid ? `[[pbas 58]] ${text}` : ` ${text}`;
  const file = join(CACHE, createHash("sha1").update(`${VOICE}|${rate}|${said}`).digest("hex") + ".wav");
  if (existsSync(file)) return Promise.resolve(file);
  return new Promise((resolve, reject) => {
    // execFile (no shell); leading space stops text that starts with "-" being read as a flag.
    execFile("say", ["-v", VOICE, "-r", rate, "-o", file, "--file-format=WAVE", "--data-format=LEI16@22050", said], (err) =>
      err ? reject(err) : resolve(file));
  });
}

createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname === "/health") { res.end("ok"); return; }
  const text = (url.searchParams.get("text") ?? "").slice(0, 400).trim();
  if (url.pathname !== "/tts" || !text) { res.statusCode = 400; res.end("text required"); return; }
  try {
    const file = await render(text, url.searchParams.get("slow") === "1", url.searchParams.get("kid") === "1");
    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.end(readFileSync(file));
  } catch (e) {
    res.statusCode = 500;
    res.end(String(e));
  }
}).listen(PORT, "0.0.0.0", () => console.log(`Lit Labs speech helper on :${PORT} (voice ${VOICE})`));
