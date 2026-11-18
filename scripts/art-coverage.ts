// npm run art:coverage : lists every word pictured in lessons 1-20 (and the placement word
// stations in that range) and whether it has cut-paper art. Exits 1 if any are missing.
// Reads the art registry from the file system so it runs in plain Node (no react-native-svg).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import lessons from "../src/data/lessons.json";
import games from "../src/data/lessonGames.json";
import pictures from "../src/data/pictures.json";
import { coverageReport, requiredPictureWords } from "../src/art/coverage";
import type { LessonGame, UFLILesson } from "../src/types/curriculum";

const dir = join(__dirname, "../src/art/words");
const index = readFileSync(join(dir, "index.ts"), "utf8");
const files = new Set(readdirSync(dir).filter((f) => f.endsWith(".tsx")).map((f) => f.replace(/\.tsx$/, "")));
const registered = (w: string) => files.has(w) && new RegExp(`\\b${w}: Art`).test(index);

const to = Number(process.argv[2] ?? 20);
const req = requiredPictureWords({ lessons: lessons as UFLILesson[], games: games as LessonGame[], pictures: pictures as Record<string, string>, to });
const r = coverageReport(req, registered);
console.log(`Pictured words, lessons 1-${to}: ${r.covered}/${r.total} have cut-paper art (${r.pct}%)`);
console.log(req.map((w) => (registered(w) ? `  ok  ${w}` : `  --  ${w}`)).join("\n"));
if (r.missing.length) {
  console.log(`Missing: ${r.missing.join(", ")}`);
  process.exit(1);
}
