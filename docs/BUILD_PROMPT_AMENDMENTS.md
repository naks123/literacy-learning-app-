# Build Prompt Amendments (Oct 27, 2026)

These amendments override the matching sections of `docs/BUILD_PROMPT.md`. They come from checking the prompt against the actual spreadsheet in `data/`.

## A. Source-of-truth precedence (replaces the "single source of truth" line in Section 0)
- **The spreadsheet wins for curriculum content:** lessons, graphemes, words, sentences, heart words, tier names and lesson ranges.
- **The build prompt wins for logic, design and stack:** the tier is gated by lesson rather than derived from XP (6.2), colors come from the vibrant column (6.1), and the stack is Expo, not Next.js or Howler.

## B. Additional parsing quirks (add to Section 5.2)
- `Grade_Band` is mixed: text (`"K"`, `"K–1"`, `"1–2"`) and **numbers** (`1`, `2`). Coerce numbers to strings before normalizing.
- `Becomes_Decodable_At` is stored as **text** (`"68"`, `"Never"`). Parse numeric strings to numbers.
- `Sub_Lessons` may be a number or numeric string (`"1"`). Always coerce to a `string[]`.
- `VIBECODE_PROMPT_GUIDE` is **not its own sheet**. It is a table inside `APP_SYSTEM_SCHEMA` (rows 10 to 18). The workbook has 4 sheets.
- Activity types missing from 7.5: `Heart Word Flash` (lesson 53) plays the base lesson with the Heart Word Card shown for every heart word taught in that tier as a review. `Decodable Reader` (88, 92, 97) uses the Word Bubbles Decodable Reader variant.

## C. Thin early lessons (add to Section 5.4)
Lessons 1 to 4 have very few decodable words (lesson 2 has only "am, ma, mam"), and several are names (Sam, Tam, Matt). Rules:
- A blend round may use 2 options when fewer than 3 distinct taught words exist. Never repeat an option.
- Generate at most as many build words as there are distinct words (minimum 1). Lesson 1 has no build part: Game 2 is trace only.
- Names (capitalized words) can be build targets but never picture distractors. Render them as word cards.

## D. Placement table (replaces the table in Section 6.7)
Each station tests only what is taught inside its own lesson range. Failing a station places the child at its "Places at" lesson.

| Station | Checks (taught in range) | Item type | Places at lesson |
|---|---|---|---|
| 0 | Warm-up (not scored) | interface practice | (none) |
| 1 | Sounds a, m, s, t (L1 to 4) | hear sound, tap letter | 1 |
| 2 | Sounds p, f, i, n (L6 to 9) | hear sound, tap letter | 5 |
| 3 | CVC with a/i: sat, pin, fit (L5 to 11) | hear word, tap picture | 10 |
| 4 | Sounds o, d, c, u, g, b (L12 to 17) | hear sound, tap letter | 12 |
| 5 | e + CVC all short vowels + plural -s: bed, cups, hens (L18 to 21) | hear word, tap picture/word | 18 |
| 6 | Late consonants + blends: frog, clap, jump (L22 to 41) | hear word, tap word | 22 |
| 7 | Digraphs ck, sh, ch, th (L42 to 53) | hear word, tap word | 42 |
| 8 | Silent e: cake vs cak, bike (L54 to 68) | hear word, tap word | 54 |
| 9 | Ending patterns + Bossy R: catch, car, bird (L69 to 83) | hear word, tap word | 69 |
| 10 | Vowel teams: rain, boat, tree (L84 to 97) | hear word, tap word | 84 |

Passing all 10 places at **lesson 98** (start of tier 9). E2E test 3 becomes: "passes stations 1 to 3, fails 4, lands at lesson 12."

## E. Scope for the Oct 28 demo (replaces the Phase 4 checkpoint wording in Section 17)
The demo is one day away. Demo-critical work, in order:
1. Demo Mode, welcome screen, grown-up gate, add reader, home path map, My Zoo.
2. Full lesson flow with Hear It, Trace & Build and Word Bubbles. Hand-check lessons 1 to 20, 45 and 54. All other lessons only need to render without crashing (smoke test).
3. Level-Up modal via the dev jump.
4. Placement.
5. A parent dashboard with demo data.

**Tracing:** author lowercase a to z first. Uppercase is P1.

## F. Ops notes to record in docs/OPEN_QUESTIONS.md and HANDOFF.md
- **Supabase free projects pause after 7 days without activity.** Note this in HANDOFF, including how to unpause.
- **Google OAuth needs a Google Cloud OAuth client** plus redirect URLs for the GitHub Pages subpath. This is a team task.
- **Demo Mode analytics are memory only.** Kids on a parent's device send analytics under the adult session.
- **Record phonemes for lessons 1 to 8 first** (a, m, s, t, p, f, i, n). The TTS fallback is weakest exactly where the demo starts.
- **Confirm the required Purdue EPICS logo asset** with the course.
- **Prototype screenshots and avatar PNGs are not in the repo yet.** The layout follows the written description, and every avatar uses SVG placeholders until art is added.
