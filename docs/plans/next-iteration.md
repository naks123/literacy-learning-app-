# Lit Labs: next iteration plan

Date: 2026-11-17. Author: lead architect.

**Inputs:**
- A full read of `app/`, `src/`, `scripts/`, `data/overrides/` and `tests/`.
- A dump of all 128 generated lessons.
- `docs/audits/child-suitability-audit.md`, cited below as **A-P0-1**, **A-P1-3** and so on.
- The binding rules in `CLAUDE.md` and `docs/BUILD_PROMPT_AMENDMENTS.md`. `docs/BUILD_PROMPT.md` is not in the repo, so the amendments and this plan are the spec.
- The user's verdict on the current look: "it still looks like Claude made it and looks like shit to be honest!" That makes the visual overhaul a first-class workstream (WS2).

---

## 0. Baseline (honest)

**Health.** On `main` at 587efae, `npm run typecheck`, `npm test` (73 tests) and `npm run data:validate` all pass, and `npm run build:web` exports. The entry bundle is 1.1 MB and the shared chunk is 0.8 MB. There is no service worker and no audio asset of any kind.

**Keep:**
- Pip's copy is warm and follows the rules.
- No XP, timers, purchases or external links in kid mode.
- Tracing is solid: it enforces the start dot and stroke direction, tracks one finger, and adapts tolerance by age.
- A seeded curriculum generator, with zod checks on lessons.
- Pseudonymous nicknames and student IDs.
- Andika for reading text. I checked the font's own preview: it has a single-storey a and g.

**Not acceptable for an unassisted 4 to 7 year old:**
1. **Wrong sounds.**
   - Short a is "aah, as in apple", and that whole string is read inside every sound-it-out.
   - About 45 intros read out letter names or junk.
   - L89 and L90 teach the wrong vowel.
   - The only backup voice is a Mac helper on port 8082, so a Chromebook goes silent when its speech stalls (A-P0-1).
2. **Answer keys that mark right answers wrong:** c vs k, ai vs ay, and the outright errors in L79, L118 and L119 (A-P0-2).
3. **Placement can be passed by looking at the pictures,** and it marks skipped lessons as "learned" (A-P0-3).
4. **The same avatar for every child in a tier,** so a pre-reader cannot find their own profile (A-P0-4).
5. **Unsuitable words and pictures:** kidnap, a knife, a firecracker (A-P0-5).
6. **Little real practice, no mastery check, inflated teacher data** (A-P1-1 to A-P1-5).
   - The blend task says the answer first.
   - Everything can be brute-forced.
   - "I read it!" self-report counts as success.
   - The done screen always shows 3 stars.
   - Heart words get dropped.
   - There is no review of earlier lessons.
7. **It looks generic.**
   - Every surface is the same white rounded card with the same soft shadow.
   - Pastel sky gradient, emoji as illustration (including in the avatars and the tier "friends"), Fredoka everywhere.
   - Grids of identical tiles.
   - Looping motion that serves no purpose (wiggling chips, a pulsing Continue, a swaying Pip, a spinning sun, drifting clouds).
8. **Slop:**
   - Four home tiles that all open the same screen.
   - An announced habitat that is never shown.
   - A "Demo Mode" badge and a dev button.
   - An unapproved Purdue logo on the kid screen.
   - An unused Supabase client and dead exports (`PurdueStamp`, `StepDots`).
9. **Performance** (my finding).
   - `useTalking` polls every 150 ms in each SpeakerButton and in Pip.
   - Pip re-renders its SVG every 150 to 320 ms forever.
   - The sun and clouds animate on the JS thread forever.
   - On a 4 GB Chromebook this is visible jank.
10. **Busywork** (my finding).
    - Rule, review and morphology lessons drill unrelated letters: "c" and "r" in "Y to I Rule".
    - Trace in digraph, VCe and affix lessons traces one arbitrary letter (s for sh, j for -ed).

---

## 1. Workstreams at a glance

| # | Workstream | Priority | Fixes | Branch |
|---|---|---|---|---|
| WS1 | Curriculum correctness (**already in progress**) | P0 | A-P0-1 (data), A-P0-2, A-P0-5, A-P1-5 (data), A-P1-10 | `feature/curriculum-correctness` |
| WS2 | Visual identity: cut-paper picture book | P0, runs in parallel | User verdict, A-P0-4, A-P1-6, A-P1-8, A-P2-1, A-P2-2, A-P2-4, A-P2-6, A-P2-7 (kid side) | `ws2-visual-identity` |
| WS3 | Audio that always works: clips, Web Audio, offline | P0 | A-P0-1 (playback), A-P1-2 (queue), A-P2-1 (sound), A-P2-5, performance | `ws3-audio-offline` |
| WS4 | Kid flow and safety: placement, gate, add-reader | P0 | A-P0-3, A-P1-7, A-P2-10 (IDs) | `ws4-kid-flow` |
| WS5 | Learning engine: decoding, review, mastery, honest data | P1 (largest learning gain) | A-P1-1 to A-P1-5, A-P1-9 (lesson), A-P2-3, A-P2-8, A-P2-9 | `ws5-learning-engine` |
| WS6 | Grown-ups: honest dashboards, safe controls, class sync | P2 | A-P1-4 (display), A-P1-7 (delete), A-P2-7, A-P2-10, `src/lib/supabase.ts` | `ws6-grownups-sync` |

**Merge order:** WS1, WS2, WS3, WS4, WS5, WS6. WS2 lands early because every later UI change builds on its kit.

**Parallelism rules:**
- **Contract commits.** WS2, WS3 and WS5 each push a first commit that contains only the API surface in section 2, with stub or compat implementations, within their first session. Everyone else codes against that and rebases.
- **WS2 compatibility promise.** WS2 must keep every existing export of `kit.tsx`, `feedback.tsx` and `tokens.ts` working with the same names and props, restyled. So WS3, WS4 and WS5 never break when WS2 merges. Old exports are deleted only in a final WS2 cleanup PR, after WS5 merges.
- **Optional fields.** Any field a workstream adds for another to consume is optional, and the consumer degrades gracefully. A partial merge never crashes.
- **Every commit runs** `npm run typecheck && npm test && npm run build:web` (CLAUDE.md). Data-touching work also runs `npm run data:build && npm run data:validate`.

### 1.1 File ownership (the merge-conflict firewall)

A file belongs to exactly one workstream. Others do not edit it, except for the named carve-outs.

| Path | Owner | Carve-outs |
|---|---|---|
| `data/overrides/**`, `scripts/build-curriculum.ts`, `scripts/validate-data.ts`, `src/data/*.json` (generated), curriculum tests (`tests/segment.test.ts`, `tests/curriculum*.test.ts`) | WS1 | none |
| `src/types/curriculum.ts`, `src/lib/curriculum/{phonemes,segment,data}.ts` (the phoneme table is data). If the WS1 builder placed the phoneme table under `src/lib/audio/`, that one file is WS1's too. | WS1 | |
| `src/theme/**` (`tokens.ts`, new `motion.ts`, new `art.ts`) | WS2 | |
| `src/components/kit.tsx`, `src/components/feedback.tsx`, `src/components/PurdueLogo.tsx`, new `src/components/ui/**` | WS2 | WS3 may replace only the body of `useTalking()` in `kit.tsx`. |
| New `src/art/**` (Pip, avatars, reader animals, vocabulary pictures, kid icons, paper helpers), new `assets/fonts/**` (if any), new `public/textures/**` | WS2 | |
| New `src/lib/identity.ts`, new `src/lib/copy/shell.ts` | WS2 | |
| `app/index.tsx`, `app/home.tsx`, `app/zoo.tsx`, `app/sounds.tsx`, `app/levelup/[tier].tsx` | WS2 | |
| `app/_layout.tsx` | WS2 (fonts) | WS3 adds exactly one line: `registerOffline()`. |
| `src/lib/audio/**` (engine), `src/lib/platform/**`, new `scripts/build-audio.ts`, `scripts/tts-server.mjs`, `public/audio/**`, `public/sw.js` | WS3 | not the phoneme data table |
| `package.json` | WS3 adds scripts | WS2 adds font packages. Each adds only its own lines. Nobody else adds dependencies without the architect's sign-off. |
| `README.md` | WS3 | WS6 appends a "Class sync" section. |
| `app/placement.tsx`, `app/add-reader.tsx`, `src/components/Gate.tsx`, `src/lib/progression/placement.ts`, `src/store/settings.ts`, new `src/lib/copy/placement.ts`, `tests/placement.test.ts`, new `tests/gate.test.ts` | WS4 | |
| `app/lesson/[n].tsx`, `src/components/games.tsx` (split into `src/components/games/*`), `src/components/Tracer.tsx`, `src/store/profiles.ts`, `src/lib/copy/pip.ts`, `tests/pipCopy.test.ts`, new `src/lib/progression/{lessonPlan,mastery,review}.ts`, `src/lib/progression/xp.ts` | WS5 | WS6 adds one optional field `classId` to `Profile` after WS5 merges. |
| `app/grownups.tsx`, `app/dev.tsx`, new `src/components/grownups/**`, `src/lib/supabase.ts` (untracked today, WS6 commits it), new `src/lib/sync/**`, new `supabase/**`, `.env.example` | WS6 | |
| `CLAUDE.md`, `docs/BUILD_PROMPT_AMENDMENTS.md` | nobody | Changes there are the user's call. |

---

## 2. Cross-workstream contracts

### 2.1 Curriculum types: WS1 owns them

The coordinator should forward this section to the running WS1 builder.

**Already in WS1's running scope:**
- `SoundRound.alsoCorrect: string[]`
- A kid-safe split of heart-word teacher notes: `HeartWord.kidTip: string`, with the teacher note in its own field.
- Corrected intro phoneme strings.

**WS1 follow-up PR** (same owner, after `feature/curriculum-correctness` merges; consumers treat every one of these as optional):

```ts
export interface BlendRound { target: string; distractors: string[]; phonemes?: string[]; pictured?: boolean }
export interface ReadRound {               // see a word, sound it out, show you understood
  word: string; tiles: Tile[];
  mode: "picture" | "listen";              // picture: pick among `choices`; listen: which of 2 spoken words matches
  choices: string[];                       // includes word; picture: 3 taught pictured words; listen: [word, minimal-pair foil]
}
export interface LessonIntro {
  kind: "newSound" | "review" | "rule";
  show: string;                            // printed big ("sh", "a‿e", "-ing"); never "_"
  phonemeIds: string[];                    // canonical ids, spoken as clips
  keyword: string | null;                  // spoken AFTER the sound, never inside it
  kidLine: string;                         // copy rules; required for review/rule lessons
}
// UFLILesson gains: phonemeIds?: string[]; kidWords?: string[]; intro?: LessonIntro
// LessonGame.game1Audio gains: readRounds?: ReadRound[]
```

**WS1 follow-up PR, generator and validator changes:**
1. **Trace** only in lessons that introduce a new single a to z letter. All other lessons get `traceLetters: []`.
2. **No sound rounds** in review, rule, syllables and morphology lessons. Their Hear It is filled with blend rounds instead. The validator requires at least 1 Hear It round per lesson.
3. **Blend and read targets** contain the lesson's focus grapheme whenever the lesson has one.
4. **Practice sentences** must be decodable from taught graphemes plus the heart words introduced so far plus capitalized names. Exceptions go in `data/overrides/sentences.json`, each with a reason.
5. **Emoji rule:** nothing newer than Emoji 13.0. That bans U+1FA70 to U+1FAFF except an allowlist of verified codepoints, and also 🛝 and 🫙. Plurals do not share their singular's picture.
6. **`kidWords`** is decodable words minus the blocklist, with names kept capitalized.

**Canonical phoneme ids (WS1's phoneme table):**
- The ids are the current keys plus `/ŏŏ/` (book), `/TH/` (voiced, as in "this"), `/yū/` (cube), `/zh/` and `/ə/`.
- `/ū/` is retired: "(as in moon)" maps to `/oo/`.
- Multi-sound phonemes are sequences. For example, "-all" is `["/aw/","/l/"]` and "-es" is `["/ĭ/","/z/"]`.
- `PhonemeInfo` is `{ file, sayAs /* sound only, never "as in", no commas */, keyword, mouthCue, continuous: boolean }`.

### 2.2 Audio API: WS3 owns it, in its contract commit

Keep `say`, `stopAll`, `sfx`, `phonemeText`, `soundItOut`, `loadVoices` and `isSpeaking` with their current signatures. Add these:

```ts
export type Item = { text: string; pauseMs?: number; clip?: string; onStart?: () => void };
export function phonemeItem(id: string, opts?: { stretch?: boolean }): Item; // recorded clip "ph/<file>", TTS fallback = sayAs
export function wordItem(word: string): Item;
export function soundsOnly(phonemeIds: string[]): Item[];                   // sounds with gaps, NEVER the whole word
export function soundItOut(word: string, phonemeIds: string[]): Item[];     // keyword never included
export function subscribeSpeaking(cb: (on: boolean) => void): () => void;
export function preloadClips(texts: string[]): Promise<void>;
```

`say()` still replaces the queue. To play a tile's own sound before the feedback line, the caller puts both in one call: `say(tileItem, ...feedback)`.

### 2.3 Visual kit API: WS2 owns it, in its contract commit (stubs allowed at first)

```ts
// src/components/ui/index.ts
<PaperScreen variant="scene" | "stage" | "book" | "board" | "adult">  // replaces Screen for new work; Screen stays as alias
<LessonStage top={ReactNode} prompt={ReactNode} pip={{line, mood, speak}}>{choices}</LessonStage>
<PaperCard seed={string|number} tone={ToneName} state="rest"|"picked"|"correct"|"faded"|"hint" onPress label size>
<LetterTile text={string} state="rest"|"picked"|"placed"|"used"|"hint" onPress size />   // Andika, ligatures off
<WordPicture word={string} size={number} />   // SVG art if hasArt(word), else vetted emoji in a paper frame, else null
export function hasArt(word: string): boolean;
<KidButton icon={KidIconName} tone label speakLabel onPress size="lg"|"md" />  // icon-first; long-press speaks label
<Pip line mood speak />                         // same props as today
<FriendArt level={1..9} silhouette? size />     // tier zoo friend
<ReaderArt nickname={string} size />            // the child's own animal (identity)
<CelebrationScene stars={1|2|3} level={number} />
export function useAttention(trigger: unknown): Animated.Value; // 3-cycle pulse to draw the eye, then rest
// src/lib/identity.ts
export type AnimalId = "otter"|"panda"|"koala"|"llama"|"robin"|"turtle"|"puffin"|"fox"|"hippo"|"seal"|"duckling"|"lamb";
export function readerPicture(nickname: string): { animal: AnimalId; tone: ToneName } | null;
export function pictureKey(nickname: string): string;  // "<adjective>|<animal>" for uniqueness
```

### 2.4 Progress data: WS5 owns `src/store/profiles.ts`

Bump the persist store to `version: 2` with a `migrate` function. Add these fields:

```ts
export type ItemId = `g:${string}` | `w:${string}` | `h:${string}`;
export interface ItemStat { seen: number; firstTry: number; box: 0|1|2|3|4; dueSession: number; lastLesson: number }
// Profile gains: items, sessions, lessonAttempts: Record<number,{tries:number;bestFirstTryPct:number}>,
//   resume: {lesson:number; stepIndex:number} | null, skipped: number[], selfCheck: {heartWords:number; sentences:number}
```

- `completed` means played and finished, and nothing else.
- Placement (WS4) and `moveLesson` (WS5) write passed-over lessons into `skipped` and never into `completed`.
- `cleanCode` keeps digits only, up to 6. Legacy codes are kept as they are.

---

## 3. WS1: Curriculum correctness (P0, in progress)

**Status:** An Opus builder is already working on `feature/curriculum-correctness`. I do not re-scope it. This section records what it owns, adds the follow-up PR, and sets the bar the reviewer checks.

**Running scope (owned files are in 1.1):**
- The unsuitable-word denylist (A-P0-5).
- Hear It answer keys and same-sound distractors, including L79, L118 and L119 (A-P0-2).
- Distractors and blend rounds limited to graphemes already taught (A-P1-10, L20 and L21).
- Wrong pictures (A-P1-10 list).
- Heart-word gaps, with teacher notes split into a separate kid-safe field (A-P1-5).
- Lesson intro phoneme strings (A-P0-1 intro junk, L89, L90, L46 and L47).

**Follow-up PR:** see 2.1.

**Why it matters for a 4 to 7 year old.** A child cannot argue with an answer key. If tapping the right "c" gets "listen again", the child learns that reading is arbitrary.

**Out of scope:** UI, the audio engine, spreadsheet edits (overrides only), and the lesson sequence or tiers.

### Acceptance (the reviewer checks each)
- `data:build` and `data:validate` pass. The `src/data` diff is generated only.
- Tests cover:
  - L22, L44, L81 and L84 have no unaccepted same-sound option.
  - L79, L118 and L119 have the right keys.
  - L20's options are all taught.
  - "kidnap", "knife" and the firecracker appear in no kid-facing field.
  - No `sayAs` matches `/as in|,/`.
  - L89 is `/ŏŏ/`, L90 is `/oo/`, and L46 and L47 differ.
  - Every heart word has a kid tip with no slash or arrow.
  - No kid-facing string has an em or en dash.
- Follow-up PR tests:
  - No trace step on L45.
  - L110 has 0 sound rounds and at least 1 blend round.
  - Every picture-mode `ReadRound` has 3 distinct pictured choices.
  - The emoji rule holds.

**Kid-suitability checks:** every kid string passes the copy rules (no em-dashes, never "wrong", "no", "bad", "fail" or "incorrect", no digits) and reads naturally aloud, with no "/", "‿" or "_".

---

## 4. WS2: Visual identity, a cut-paper picture book (P0, parallel)

**Goal.** Make Lit Labs look like a children's picture book made from cut and torn paper, not like an app template. Do it with one committed art direction, executed through tokens, a small kit, custom SVG art, and a different layout for each kind of screen.

**Why it matters for a 4 to 7 year old.**
- Young children read pictures before words. A coherent illustrated world tells them where they are and what to tap.
- Their own animal tells them which profile is theirs (fixes A-P0-4).
- Calm, purposeful motion keeps attention on the letter rather than on a spinning sun.

**Owns:** see 1.1. Do the contract commit (2.3) first, then restyle behind the compatibility promise.

### 4.1 Art direction (commit to this, no alternatives)

**Aesthetic: cut-paper collage**, in the tradition of Eric Carle and Ezra Jack Keats picture books. Everything is made of flat sheets of colored paper with slightly irregular, scissor-cut edges, laid on top of each other.
- Depth comes from stacking, not from blur.
- Texture comes from paper grain, not from gradients.
- There are no glossy highlights, no gradients, and no soft drop shadows anywhere on kid screens.

**Five rules an engineer can check:**
1. **Edges are cut, not rounded.**
   - Every kid surface (cards, buttons, tiles, bubbles, hills, Pip) uses a path from `src/art/paper.ts`.
   - `cutRect(w, h, seed, roughness=0.012)` returns a deterministic, slightly irregular quadrilateral with corner radii varying from 6 to 14 px.
   - `tornEdge(width, seed)` returns a wavy edge for hills and torn notes.
   - No two adjacent surfaces share a seed. `borderRadius` is banned on kid screens, except perfect circles for dots.
2. **Stacked-paper shadow.** Each raised surface draws the same path again behind itself, offset by (3, 4) px at scale 1 and filled with `paper.shadow`. Opacity is 1, blur is 0. Pressing a surface moves it onto its shadow: translate (3, 4) over 90 ms.
3. **Grain.**
   - On web, the root view has a `background-image` of `public/textures/grain.svg`: a 200 x 200 `feTurbulence` noise at 6% opacity, multiplied over the paper color and set through a web-only style in `src/lib/platform`. WS2 may add `src/lib/platform/texture.web.ts` and `texture.ts`; this carve-out is agreed with WS3.
   - Native gets a flat color.
   - No per-element filters, which matters for performance on low-end Chromebooks.
4. **A limited palette, used flat:** at most 3 paper colors per card plus ink. Color carries meaning (see the roles), never decoration alone.
5. **Slight rotation.** Cards, stickers and friend cut-outs rotate by ±1.5° to ±3°, chosen deterministically from their seed. Letters and words being taught are **never** rotated or skewed.

### 4.2 Type system

| Use | Face | Package | Notes |
|---|---|---|---|
| Kid display: titles, button labels, Pip's bubble | **Grandstander** 700 and 800 | `@expo-google-fonts/grandstander` (0.4.1) | Hand-made, picture-book feel. Never used for letters being taught. |
| Anything a child is learning to read: letters, tiles, words, sentences, heart words, tracing guides | **Andika** 400 and 700 (already installed) | `@expo-google-fonts/andika` | Single-storey a and g (verified from the font's own preview). **Ligatures off**, because the preview shows an "fi" ligature: `fontVariantLigatures: "none"` and `fontFeatureSettings: '"liga" 0, "clig" 0'` on web, in `LetterTile` and every `read*` text style. |
| The grown-up area | **Atkinson Hyperlegible** 400 and 700 | `@expo-google-fonts/atkinson-hyperlegible` (0.4.1) | Calm and editorial. Different from the kid register on purpose. |

- Remove Fredoka. The `font` token keeps its keys (`ui`, `uiBold`, `read`, `readBold`) for compatibility and adds `display`, `displayHeavy`, `adult` and `adultBold`.
- Load fonts in `app/_layout.tsx` with `useFonts`, and keep the paper-colored splash until they load.
- Type scale, at scale 1 (1366 x 820): letter hero 240, letter card 150, tile 96, word 72, sentence 64, display title 56, button label 30, Pip bubble 26. Grown-up: 15, 17, 22 and 32.

### 4.3 Palette (exact tokens for `src/theme/tokens.ts`)

```ts
export const paper = {
  cream: "#F4EBDD",   // page / kid background
  kraft: "#E3CDA4",   // lesson "table" sheet, ground
  white: "#FBF8F1",   // cards (warm, never pure #FFF)
  shadow: "#B9A684",  // stacked-paper shadow
  line: "#D8C7A6",    // dashed slots, rules
} as const;
export const ink = { base: "#2B2118", soft: "#6B5A47", faint: "#A8977E" } as const; // replaces #24233A family
export const tone = {
  tomato: "#E0523A", marigold: "#F2A93B", leaf: "#4C9A5A", pond: "#2F6E9E",
  plum: "#7B4E8E", rose: "#D9577A", teal: "#2C8C84", sand: "#D9B98A", night: "#2B3A55",
} as const;
export type ToneName = keyof typeof tone;
// Roles (meaning is fixed): sound = tomato, action = pond, success = leaf, focus = marigold, heart = rose.
// role.X.fill = tone at 18% over paper.white (precomputed hex), role.X.stroke = tone darkened 25% (precomputed hex).
```

- **Compatibility:** remap the existing `surface`, `sky`, `role`, `candy`, `party`, `gold` and `heart` exports onto these values, so screens WS2 does not touch adopt the palette automatically. `sky` becomes `paper.cream`. `party` becomes `[tomato, marigold, leaf, pond, plum, rose]`.
- **Contrast checks** go in a unit test (`tests/tokens.test.ts`), computed with the WCAG formula:
  - `ink.base` on `paper.cream` is at least 12:1.
  - `ink.base` on `marigold` is at least 7:1.
  - `#FBF8F1` on `leaf`, `pond`, `tomato` and `plum` is at least 3:1 (large text only; kid labels are 30 px bold).
  - `ink.base` on every `role.fill` is at least 7:1.
- The 9 tier theme colors from `avatars.json` (generated) are used only on the friends' own art. Kid UI chrome uses `tone`.

### 4.4 Illustration (custom SVG, in `src/art/**`)

Every piece is built from `cutRect` and `tornEdge` shapes and freehand paths with the same 2 to 3 px cut wobble. Fills come only from `tone`, `paper` and `ink`. There are no strokes except ink details such as eyes and mouths. Use a 120 x 120 viewBox unless noted.

1. **Pip** (`src/art/Pip.tsx`, replacing the drawn `PipFigure` in `kit.tsx`).
   - A cut-paper zookeeper: a marigold safari hat with a tomato band, a teal shirt, a kraft satchel, and two-tone paper cheeks.
   - Keep the 6 moods (waving, talking, cheering, listening, thinking, pointing) as different arm cut-outs.
   - The mouth opens only while `subscribeSpeaking` reports speech. Pip blinks every 3 to 6 s.
   - No sway loop. A small hop happens only on a new line, and not in calm mode.
2. **Tier zoo friends** (`src/art/friends/*.tsx`, 9 files) replace `TIER_EMOJI` and `TIER_PROP`.
   - Draw each from its `avatars.character` value in the spreadsheet: Scribbler, Bunny, Puppy and so on.
   - Each has its own colorway plus one paper prop.
   - The silhouette form is the same shape filled `paper.shadow` with a hand-cut "?" tag. Never the alien emoji.
3. **Reader animals** (`src/art/readers/*.tsx`, 12 animals): otter, panda, koala, llama, robin, turtle, puffin, fox, hippo, seal, duckling and lamb. Head-and-shoulders portraits on a paper disc whose color comes from the nickname adjective (12 tones and tints).
4. **Vocabulary pictures** (`src/art/words/<word>.tsx` plus a registry `src/art/words/index.ts`), replacing emoji.
   - **Required:** every word used in a pictured option in lessons 1 to 20, plus placement station 3, plus L1 picture tap (apple, ant, ax, sun, dog).
   - **Stretch:** lessons 21 to 41.
   - `scripts/art-coverage.ts` (WS2-owned, `npm run art:coverage`) lists the pictured words per lesson from `src/data/lessonGames.json` and reports the ones missing art. Lessons 1 to 20 must be at 100%.
   - **Style:** one object, centered, 3 to 8 shapes, recognizable by a 4-year-old with no text.
   - Each file has a one-line comment naming what it depicts. The reviewer opens `/dev/art` (a grid gallery route that exists only under `__DEV__`, owned by WS2 as `app/dev-art.tsx`) and checks each picture.
   - `WordPicture` renders the art. Otherwise it falls back to the vetted emoji in a paper frame. **Within one round, either all options are art or all are emoji.** `hasArt` exists so WS5 can make that decision.
5. **Kid icon set** (`src/art/icons.tsx`): play, home, speaker, next arrow, restart, hint bulb, eraser, check, heart, star, paw, zoo, sounds, slide hand, turn sideways, mouth.
   - Cut-paper glyphs that kid screens use instead of `MaterialCommunityIcons`. MaterialCommunityIcons remain in the grown-up area only.
   - Kid icons are at least 40 px. Every emoji in kid chrome (🏆, ❤️, 👄, 📖, 🎓 and so on) is removed.
6. **Scenery** (`src/art/scenes/*.tsx`): torn-paper hills (2 layers, kraft and leaf tints), one paper sun (static), and paper bushes. **No animated clouds and no spinning sun.**

### 4.5 Layout by screen (no single card template)

| Screen | Layout | Owner of the behavior |
|---|---|---|
| **Welcome** (`app/index.tsx`) | A cork-colored (`sand`) **bulletin board** with paper cut-out reader cards pinned on it (a paper pin dot), each rotated by its seed and offset in a loose staggered arrangement, not a grid. The card is the child's `ReaderArt` (at least 150 px), the nickname in Grandstander 22, and a small 40 px tier friend badge in a corner. Pip peeks from behind a bush at the bottom left. "Add a reader" and "Grown-ups" are small kraft paper tags at the bottom right (grown-up controls, deliberately quiet). The kid credit line and the Purdue logo are removed from this screen. | WS2 |
| **Home and path** (`app/home.tsx`) | A **landscape picture-book spread**. Torn hills fill the lower 45%. The path is a row of paper stepping stones winding left to right. Finished stones carry a paper star. The current stone holds the child's `ReaderArt` with one big tomato paper **Play** circle (at least 150 px) beside it. The last stone is a paper gate with the next friend's silhouette. Skipped lessons are plain stones. **No numbers** anywhere. **The four activity tiles are deleted.** My Zoo and My Sounds are two wooden signposts (icon-first) at the left edge. Pip's line: the greeting, or "Your next friend is almost here!" when 3 or fewer stones remain. | WS2 |
| **Lesson stage** (WS5 renders it with WS2's `LessonStage`) | A kraft "table" sheet fills the stage. The top strip has the home icon, 3 paper pennant flags for progress (Listen, Read and Write, Sentence), and the speaker. Pip sits bottom left with a torn-paper note as the speech bubble. Choices are `PaperCard`s, each with its own seed, rotation and tone tint. Letters and words in Andika are never rotated. Choice layout varies by game: Hear It is a fanned row; Read It has the word large at center with tiles under it and the slider beneath; Build It has slots on a paper strip and tiles scattered like loose cut-outs; Bubbles has the sentence on a lined paper strip. | WS5, using WS2's kit |
| **Done** (`CelebrationScene`) | The friend stands center on a paper podium. 1 to 3 cut-paper stars (`stars` prop, real count) drop onto a ribbon, one after another. A few paper confetti pieces fall from the top edge only, 600 ms, once. Two big icon buttons: restart and home. | WS2 builds it, WS5 uses it |
| **My Zoo** (`app/zoo.tsx`) | A **zoo map**: a paper path past 9 enclosures (paper fences), each a habitat strip in the friend's colorway. Met friends stand in their enclosure. Unmet friends are a silhouette behind a closed gate. Tap a met friend to hear its kid line from `src/lib/copy/shell.ts` (A-P1-8, no `literacyStage` jargon). The current friend has a paper heart tag. | WS2 |
| **My Sounds** (`app/sounds.tsx`) | A **sticker book**: two facing lined pages. Sounds are round paper stickers (`intro.show`, tap to hear `phonemeItem`). Words are rectangular stickers, each with its `WordPicture`. "Show a grown-up" (party icon) turns the book into a full-page "Look what I can read!" spread. Words come only from `kidWords` of lessons in `completed` (never `skipped`) that have art or a picture. Names stay capitalized (A-P2-6). | WS2 |
| **Level-Up** (`app/levelup/[tier].tsx`) | Two paper curtains part over 700 ms to reveal the friend's silhouette. Its paper pieces fly in and assemble (5 to 7 pieces, 600 ms, once), then the badge ribbon drops. Delete the "Welcome to {habitat}" line, since no habitat scene exists (A-P1-8). In calm mode the curtains fade. | WS2 |
| **Placement** (WS4) | Uses `PaperScreen variant="board"` and `PaperCard`. One item at a time, center stage, no score shown. | WS4, using WS2's kit |
| **Grown-ups** (WS6) | `PaperScreen variant="adult"`: a flat `#F7F3EC` page, Atkinson Hyperlegible, 1 px `paper.line` rules, square 8 px radius controls, no candy buttons, no rotation, no grain. Color is used only for data (the role tones for skills). It reads like a calm school report. | WS6, using WS2's tokens |
| **Rotate guard** (in `PaperScreen`) | When height is greater than width on kid variants: a full-screen paper tablet turning sideways (the "turn sideways" icon, large), Pip says "Turn me sideways!" from `shell.ts`, and audio pauses (A-P2-4). | WS2 |

### 4.6 Motion (`src/theme/motion.ts`)

Motion only ever communicates something: a change of state, attention, or a reward. Constants:
- `press`: 90 ms translate onto the shadow.
- `settle`: a spring with damping 14 and stiffness 180.
- `appear`: a 160 ms fade plus 8 px rise.
- `stagger`: 50 ms.

| Event | Motion | Calm mode |
|---|---|---|
| Correct | The card lifts 4 px. A leaf-green paper **check stamp** lands on its corner (scale 1.25 to 1, 180 ms). 5 small paper bits pop out of the card only (350 ms). The `correct` chime from WS3. | Stamp only |
| Miss | The card tilts ±3° twice (240 ms total), and its edge turns marigold for 600 ms. Never red, no screen flash. | Edge color only |
| Attention (`useAttention`) | A 1 to 1.06 scale pulse, at most 3 cycles, then rest. Restarted only by WS5's idle prompt or a new prompt. | Edge color only |
| New prompt | Pip hops once. The bubble note "unfolds" (scaleY 0.6 to 1, 160 ms). | Fade |
| Lesson done, Level-Up | See 4.5. These are the only celebrations bigger than a card. | Fades |
| Ambient | **None.** Remove all `Animated.loop`s that run without user input: GameChip wiggle, Continue pulse, Pip sway, Sparkles twinkle, sun spin, clouds, the home stop pulse, and the AvatarBadge bob. Pip's blink is the only idle animation. | |

- `SuccessFlash` (the full-screen green wash) is deleted (A-P2-1). `celebrate()` keeps its signature and now plays the chime and broadcasts to the card stamp.
- Calm mode defaults to on when the active reader's `ageBand` is 4 or 5. WS4 implements the setting. WS2's `useCalm()` reads it.
- `Pip`'s frame ticker runs only while speaking.

### 4.7 Identity (A-P0-4)

- `src/lib/identity.ts` (2.3) parses the generator's adjective and animal from the nickname.
- The adjective maps to one of 12 tones or tints that stay distinguishable for color-blind children: pair each hue with a pattern (dots, stripes or plain) on the disc.
- The welcome card shows `ReaderArt`.
- WS4's add-reader offers only nicknames whose `pictureKey` is unused on the device.

**Out of scope for WS2:** game logic, placement logic, the gate, copy for lessons (`pip.ts`), audio internals, and grown-up data and logic.

### Acceptance
- **Tests:**
  - `tests/tokens.test.ts`: the contrast pairs in 4.3.
  - `tests/identity.test.ts`: all 144 adjective and animal pairs give a unique (animal, tone, pattern), and an unknown nickname returns null.
  - `tests/paper.test.ts`: `cutRect` is deterministic per seed, stays within ±2% of w and h, and its corner radii fall between 6 and 14.
  - `tests/shellCopy.test.ts`: the copy rules on every string in `shell.ts`, including no digits.
- `npm run art:coverage` reports 100% for lessons 1 to 20.
- **Grep checks (run by the reviewer):**
  - No `borderRadius` in `app/{index,home,zoo,sounds}.tsx` or `src/components/ui/**`, except circles.
  - No `LinearGradient` on kid screens.
  - No `Animated.loop` outside `useAttention` and Pip's blink.
  - No `Fredoka` anywhere.
  - No emoji literals in kid-screen JSX outside the `WordPicture` fallback.
- **Screenshots in the PR:** Welcome (3 readers in one tier, so 3 different animals), Home, a Hear It round, Read It, Build It, Done, Zoo, Sounds, Level-Up, iPad portrait (rotate guard) and Grown-ups. Each at 1366x768 and 1024x768.
- **Performance:** on an idle home screen, the React profiler shows no commits for 5 s, and the Chrome performance panel shows no long tasks over 50 ms after load. Record the results in the PR.
- The kit's compatibility promise holds: `git stash` the screen changes, and the old screens still typecheck and render with the new look.

**Kid-suitability checks:**
- Every kid tap target is at least 64 px at scale 0.55.
- Every kid button is icon-first with `speakLabel`.
- No numbers on kid screens.
- Taught letters are never rotated, ligated or set in Grandstander.
- No motion without a cause.
- Pip's lines and the zoo friend lines follow the copy rules.

---

## 5. WS3: Audio that always works (P0)

**Goal.** Every word, sentence and Pip line plays from a pre-made clip on Chromebook Chrome and iPad Safari, including offline, with device TTS only as the last resort. Phonemes play from recorded clips.

**Why it matters.** A pre-reader is completely dependent on audio. Today a stalled Chrome speech engine means silence, and the lesson is over.

**Owns:** see 1.1 (engine only, not the phoneme data table). Do the contract commit (2.2) first.

### Scope
1. **`scripts/build-audio.ts`** (`npm run audio:build`, `npm run audio:check`).
   - Collect every fixed utterance:
     - all exported string arrays in `src/lib/copy/*.ts`
     - every word in kid rounds and choices
     - every `kidWords` entry, sentence, sentence token and heart word
     - every kid tip, intro `kidLine` and keyword
     - fixed fragments ("Listen!", "What word?")
   - Normalize each text (trim, collapse spaces) and hash it with sha1, giving `public/audio/<hash>.mp3` plus `public/audio/manifest.json` mapping text to { file, ms, placeholder? }.
   - Use ElevenLabs when `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` are set (read from `.env.local`, never logged or committed). Otherwise use macOS `say` plus `afconvert` to AAC.
   - Mono at 32 to 48 kbps, under 15 MB in total. The build is incremental.
   - Only curriculum text is sent to the vendor, never child data.
2. **Phoneme clips** at `public/audio/phonemes/<file>.mp3` are human recordings: no schwa on stops, continuous sounds held about 600 ms.
   - Write `docs/AUDIO_RECORDING_GUIDE.md`, which `audio.ts` references but which does not exist. It includes a checklist of every `file` id in lesson order, with L1 to L8 first (amendment F).
   - Until a recording exists, `audio:build` may make a placeholder from `sayAs` and flag it.
   - `audio:check` lists missing and placeholder phonemes for L1 to L41. It fails only when a manifest entry points at a missing file.
   - **Engineers do not fake recordings.**
3. **Playback.**
   - `src/lib/platform/clips.web.ts`: one shared `AudioContext` (moved into `src/lib/platform/audioContext.web.ts` and shared with sfx), unlocked on the first `pointerdown` and resumed after Safari's "interrupted" state, `decodeAudioData`, and an LRU cache of about 150 buffers.
   - `src/lib/platform/clips.ts`: a native stub using `expo-audio`.
   - The queue plays the clip if the manifest has it. Otherwise it uses web speech. A clip that fails to load falls back to TTS.
4. **Delete the port-8082 backup and `scripts/tts-server.mjs`**, and update the README and the `demo` script. Shipped clips replace them.
5. **Sound only in sound-it-out.**
   - `soundItOut` and `soundsOnly` use `phonemeItem`, never the keyword.
   - `phonemeText()` returns `sayAs` only.
   - `stretch` lengthens continuous sounds, for blending.
6. **Read-along timing** (A-P2-5): `onStart` fires on the actual start of each clip or utterance.
7. **Offline:** `public/sw.js` plus `src/lib/platform/offline.web.ts` (`registerOffline()`, a one-line call in `_layout.tsx`).
   - Network first for the app shell and chunks.
   - Cache first for `public/audio/*` and `public/textures/*`.
   - Pre-cache phonemes and copy-file clips on install.
   - Respect the GitHub Pages sub-path.
8. **Sound effects** (A-P2-1). `correct` becomes a soft two-note marimba-like chime (sine plus a decaying 3rd harmonic), with no noise burst and no cash register. `levelUp` is a short rising fanfare. `tryAgain` stays soft and low.
9. **Performance:** `subscribeSpeaking`, plus the `useTalking()` body swap in `kit.tsx` (the carve-out). No intervals.

**Out of scope:** copy, game logic, visuals, human recording, native builds.

### Acceptance
- `audio:build` then `audio:check`: manifest coverage of fixed utterances is 100% (the script prints it), and the size is under 15 MB.
- `tests/audio.test.ts` (with the platform layer mocked):
  - `soundItOut("cat", ["/k/","/ă/","/t/"])` has no item matching `/as in|apple/`.
  - `soundsOnly` never contains the word.
  - A manifest hit plays through the clip path, and a miss falls back to TTS.
  - `say(a, b)` plays a then b, and `stopAll()` cancels both.
- **Manual check, recorded in the PR with device and OS:**
  - Chromebook, or Chrome with speech synthesis stubbed out: every Pip line plays.
  - iPad Safari: the first tap unlocks audio, and audio still works after a lock and unlock.
  - Airplane mode after one visit: the app and L1 work.

**Kid-suitability checks:**
- No prompt depends on missing TTS.
- The reviewer listens to `correct` at full volume on a Chromebook speaker, and to /b/, /t/ and /k/ for schwa.

---

## 6. WS4: Kid flow and safety (P0)

**Goal.** Honest placement, a gate that a 7-year-old cannot pass, and safe reader setup.

**Why it matters.** A placement passed by looking at the pictures drops a non-reader at lesson 98 (A-P0-3). A weak gate lets kids delete readers or skip lessons (A-P1-7).

**Owns:** see 1.1. It uses WS2's kit (`PaperScreen`, `PaperCard`, `KidButton`) and WS2's `identity.ts`. It does not edit `profiles.ts`: use `useProfiles.getState().update()` with the 2.4 fields.

### Scope
1. **Placement** (`placement.ts`, `placement.tsx`).
   - Keep the amendment D stations and their "Places at" lessons. The amendments win.
   - Each station has 3 items with 4 options. **Passing needs 3 of 3.** Chance passing drops from 26% to 1.6%.
   - Only station 3 (hear word, tap picture) shows pictures. All 4 options must have WS2 art (`hasArt`) and be distinct non-plural words, for example cat, pig, map and sun.
   - Stations 4 to 10 show **text only**, with no picture on any option.
   - Taps give neutral feedback: a soft pop and a varied "Okay! Next one." from `src/lib/copy/placement.ts`. Never signal right or wrong.
   - On placing, write `placementLesson`, `currentLesson`, `xp` and `skipped: [1..placed-1]`. **Never write `completed`.**
   - "Start from the beginning" becomes a small corner icon behind the gate.
2. **Gate** (`Gate.tsx`).
   - Remove press-and-hold.
   - Show a typed answer to a two-digit plus one-digit sum ("Type the answer: 47 + 8") on an on-screen number pad, so no system keyboard appears.
   - A wrong answer locks the gate for 30 s.
   - The gate never speaks. Grown-up register, Atkinson Hyperlegible.
   - Export the pure helpers `makeGateQuestion(seed)` and `gateReducer` for tests.
3. **Add a reader** (`add-reader.tsx`).
   - Offer 4 nicknames whose `pictureKey` is unused on the device, and show each with its `ReaderArt`.
   - The student ID is **digits only**, up to 6 (A-P2-10), with the helper text "Student number (digits only)". Keep the uniqueness check.
   - The age band stays optional.
4. **Calm default** (`settings.ts`). Calm mode stays a device setting, but `useCalm()`'s input adds the rule "or the active reader's `ageBand` is 4 or 5".
   - Export `calmFor(settings, ageBand)` for WS2 to call.
   - The selector lives in WS4's file. WS2 imports it.

**Out of scope:** the screens WS2 owns, the lesson, and grown-up dashboards.

### Acceptance
- `tests/placement.test.ts`:
  - Pass stations 1 to 3 and fail 4: land at lesson 12 (amendment D).
  - 2 of 3 correct fails a station.
  - Every station has 4 options.
  - Stations 4 to 10 have no picture flag.
  - Station 3's options all satisfy `hasArt` (import from WS2, or a fixture until WS2 merges).
  - The placement write contains `skipped` and no `completed`.
- `tests/gate.test.ts`:
  - Questions are two-digit plus one-digit.
  - A wrong answer locks for 30 s.
  - The lock clears after 30 s.
- **Manual check:** after placement at 42, My Sounds shows no words and Home shows plain stones. "Start from the beginning" needs the gate. The PR includes screenshots.

**Kid-suitability checks:**
- Placement's spoken prompt can be replayed.
- No right or wrong signal during placement.
- The gate is unreadable and unsolvable for a child of 7 or under.
- Placement copy passes the copy rules (`tests/placementCopy.test.ts`).

---

## 7. WS5: Learning engine (P1, the biggest learning gain)

**Goal.** Each lesson makes the child blend and decode on their own, reviews earlier learning on a spaced schedule, records only honest first-try evidence, and moves on only when the child is ready, without ever trapping them.

**Why it matters (science of reading):**
- Oral blending from separate sounds.
- Decoding print to meaning without hearing the word first.
- Encoding.
- Heart words taught by their tricky part and then checked.
- Cumulative, spaced retrieval.
- Mastery before the sequence moves on.

**Owns:** see 1.1. Do the contract commit (2.4) first. Build all game UI from WS2's kit (`LessonStage`, `PaperCard`, `LetterTile`, `WordPicture`, `KidButton`, `CelebrationScene`, `useAttention`). Do not restyle locally.

### Scope
1. **Split `games.tsx`** into `src/components/games/{HearIt,ReadIt,BuildIt,HeartCheck,Bubbles,PictureTap,Review}.tsx`, with an `index.ts` re-exporting them.
   - `useIdlePrompt(replay, target)` (A-P2-3): re-say the prompt after 8 s without input, then pulse the correct option with `useAttention` at 20 s, once.
2. **`lessonPlan.ts`**, a pure `buildLessonPlan(n, profile)`. Steps, in order:
   1. intro
   2. review warm-up: up to 3 due items
   3. sound rounds: at most 2
   4. blend rounds: at most 2
   5. Read It: 2, when `readRounds` exists, otherwise skipped
   6. trace: only if the data has trace letters
   7. build: at most 2
   8. **all** of this lesson's heart words, each with a check (fixes so, should, here and brother)
   9. sentence
   10. done
   - **Hard cap of 14 interactive items.** Trim review first, then the second blend round, then the second build word. Trimmed heart words go into review at box 0.
   - The progress pennants map to Listen, Read and Write, and Sentence.
3. **Hear It.**
   - **Sound rounds:** `phonemeItem`, then "Tap the one that says it." With `alsoCorrect`, it is "Tap every one that says it", and any correct option counts.
   - **Blend rounds:** `soundsOnly(phonemes)`, then "What word?". **Never say the word first.**
     - Use picture options when every option `hasArt`, or when all have vetted emoji (never mixed).
     - Otherwise, each card has a separate small listen button (no answer recorded) and the card body selects.
     - On a miss, replay slowly with the first sound stretched and highlight the first tile.
     - Say the word once the child answers correctly.
4. **Read It (new)**, the "Blending Slider" from the spreadsheet.
   - Large Andika tiles. Tapping a tile plays its sound.
   - A paper paw slider (at least 64 px tall) under the word plays the stretched sounds as it passes each tile, then the word at the end.
   - The word is never spoken before the first slide.
   - Then: picture mode is "Which picture is it?" with 3 `WordPicture` cards. Listen mode has two big speaker buttons, each with a separate select check.
   - Record `w:<word>`.
5. **Build It.**
   - The first tap on a tile plays its sound and lifts it as "picked". A second tap, or a tap on the slot, places it.
   - Feedback is queued after the tile's sound via `say(tileItem, ...feedback)` (A-P1-2).
   - Record `g:` per misplaced tile and `w:` per word.
6. **HeartCheck.**
   - Teach: the heart-marked word, then Pip says the word and the `kidTip`.
   - Check: "Find said!" among 3 text cards (no audio on tap).
   - Record `h:<id>` honestly. **Delete "I read it!"** The practice sentence becomes a "Read it to me" icon that is not scored.
7. **Bubbles.**
   - Tile sounds queue before feedback.
   - The read-along is driven by `onStart`.
   - The end screen has "Read it to me" plus Continue. "I read it!" is deleted, and only a tap on the read-along counts, into `selfCheck.sentences`.
8. **Trace.**
   - "Done" unlocks only when all strokes are completed (remove the 60% shortcut).
   - First try counts only with no off-path drift and no Clear.
   - Pip names the buttons. Restyle with WS2's kit.
9. **Picture Tap (L1):** record misses.
10. **`mastery.ts`.**
    - First-try percentage is computed over new-content items only.
    - Stars: 3 at 90% or more, 2 at 70% or more, otherwise 1 (never 0).
    - Advance at 80% or more, or on the 2nd attempt. After a 2nd attempt, missed items go to review at box 0 and the dashboard flags the lesson.
    - Otherwise stay on the lesson. Pip says "Let's play this one again next time!", and the next try reshuffles (seed `n-attempt`) and leads with the missed items.
11. **`review.ts`.**
    - Leitner boxes 0 to 4 with intervals of 1, 2, 4, 8 and 16 sessions. A first-try success moves an item up one box, a miss moves it to box 0.
    - `dueItems(profile, n, 3)` picks only from earlier lessons in `completed`.
    - Items render as a sound round (`g:`), a picture blend (`w:`) or a heart check (`h:`).
12. **Resume** (A-P2-8): on entry Pip asks "Keep going, or start over?" with two icon buttons.
13. **Done:** `CelebrationScene` with the real stars and 2 buttons (restart and home). Remove "My sounds" and the "N more stops" countdown.
14. **Intro:** uses `lesson.intro` when present.
    - newSound: "This letter makes this sound:", then the phoneme clip twice, then the keyword.
    - Other kinds: `kidLine`.
    - The mouth cue becomes a spoken extra behind a mouth icon. No printed cue text.
15. **Store (2.4):**
    - Migration from v1.
    - `moveLesson` writes `skipped`.
    - `recordItem(skill, firstTry, itemId?)`.
    - `cleanCode` keeps digits only.
16. **`pip.ts`:** add `blendPrompt`, `readStart`, `readChoose`, `heartFind`, `reviewStart`, `againNextTime`, `idleNudge`, `resumeAsk` and `doneChoices`, each with 3 or more variants. No counts, no renames.

**Out of scope:** data generation, the audio engine, kit styling, and the home, placement and grown-up screens.

### Acceptance
Tests:
- `tests/lessonPlan.test.ts`:
  - At most 14 items for all 128 lessons, both empty and with a full review queue.
  - L24, L32, L34 and L58 include all 3 heart words (or send the trimmed ones to review).
  - No trace on L45 once WS1's follow-up has merged.
- `tests/mastery.test.ts`:
  - Star thresholds.
  - 79% on the 1st attempt stays. 79% on the 2nd attempt advances and flags. 80% advances.
- `tests/review.test.ts`:
  - Box transitions.
  - L3 items appear in L6's warm-up.
  - Never skipped or future lessons.
- `tests/profilesMigrate.test.ts`: a v1 fixture migrates without loss.
- RNTL component tests:
  - No whole-word item before a blend answer.
  - A listen-button tap records nothing.
  - `alsoCorrect` is accepted.
  - Read It does not say the word before a slide.
  - No "I read it" text is rendered.

Manual check of L1, L5, L22, L45, L54, L84 and L110, with notes in the PR:
- c is accepted in L22.
- Every prompt is spoken.
- The idle prompt fires.
- A 50% run repeats the lesson.
- L45 takes under 8 minutes at a child's pace.

**Kid-suitability checks:**
- Nothing can be won by trial and error without the miss being recorded.
- No text-only instruction.
- Exploring (listen buttons, a first tap on a tile) is never punished.
- Copy rules hold.

---

## 8. WS6: Grown-ups, honest dashboards and class sync (P2)

**Goal.** Grown-ups see true, actionable information, destructive actions are safe, leftovers are gone, and (when configured) a club's shared Chromebooks share each child's progress with no identifying data.

**Why it matters.** Club kids rarely get the same Chromebook twice, so local-only progress gets lost. Inflated "first try" numbers hide the children who need help.

**Owns:** see 1.1. Depends on 2.4. Merges last. Styling follows WS2's `adult` variant (4.5).

### Scope
1. **Dashboard** (split `grownups.tsx` into `src/components/grownups/{ReaderView,Classroom,SettingsPanel,SyncPanel}.tsx`).
   - "Needs practice": items in box 0 to 1 with at least 2 tries. "Strong": box 3 or higher.
   - Per-lesson attempts and stars.
   - Self-check counts are shown separately (A-P1-4).
   - `skipped` lessons are labeled "Placed past" and are not counted as learned.
   - "Needs a boost" uses mastery flags.
   - CSV adds `needs_practice` and `placed_past`.
   - Fix the en dash at `grownups.tsx:62`.
2. **Safe controls:** delete requires typing DELETE. "Set the lesson" confirms with the lesson name.
3. **Leftovers** (A-P2-7).
   - The "Demo Mode" badge becomes a sync chip: "On this device only" or "Synced 2 min ago".
   - The "All 128 lessons" button and `app/dev.tsx` exist only under `__DEV__`; otherwise the route redirects to `/`.
   - The Purdue lockup stays in the grown-up footer only, until the course confirms the asset.
4. **Class sync** (`src/lib/sync/**`, `supabase/migrations/0001_init.sql`). It appears only when `isSupabaseConfigured`. With no env vars there is **no** sync UI at all.
   - **Auth:** the teacher signs in with an email one-time code. A device uses anonymous sign-in and joins a class through `join_class(code)`, a security definer function, with the teacher typing the 6-character code on that device.
   - **Tables** (RLS on all of them):
     - `classes(id, owner, name, join_code)`
     - `class_members(class_id, user_id, role)`
     - `students(id uuid, class_id, student_code check '^[0-9]{1,6}$', nickname check '^[A-Z][a-z]+ [A-Z][a-z]+ [0-9]{2}$')`. The client also checks the words against the generator's lists.
     - `progress(student_id, current_lesson, completed int[], skipped int[], lesson_dates jsonb, stars jsonb, items jsonb, lesson_attempts jsonb, days_played date[], placement_lesson, moved_at, counters jsonb, updated_at)`
   - **Never synced:** `activity` text, `ageBand`, `resume`, anything a child types, or any name, birthdate, photo or audio.
   - `payload.ts` builds rows from an **allowlist**.
   - **`merge.ts`** (pure):
     - Unions for `completed`, `skipped` and `days_played`.
     - Minimum for `lesson_dates`.
     - Maximum for `current_lesson`, unless `moved_at` is newer (a teacher move wins).
     - The higher `seen` wins per item.
     - Per-device G-counters for `counters`.
     - A star union.
   - **`engine.ts`:** push on lesson complete and every 60 s while online, pull on app open and on the reader picker. It queues offline, never blocks kid UI, and shows errors only to grown-ups.
   - Pulled students become ordinary profiles with `classId` (the one carve-out in `profiles.ts`, after WS5 merges).
5. **README section:** applying the migration, the 7-day pause on free Supabase projects and how to unpause one (amendment F).

**Existing work to start from.** The branch `feature/supabase-db` (commit e4260ce, 13 files, about 2,000 lines) already contains a schema, RLS tests (`supabase/tests/rls.sql`) and a sync engine with tests. The WS6 engineer starts by reviewing that branch against this section and keeps whatever already meets it. Specifically check: the allowlist payload, no `activity` text and no `ageBand`, the nickname and student-code check constraints, and the merge semantics. Rewrite whatever does not meet the section. Do not merge it as-is.

**Out of scope:** Google OAuth, parent accounts, realtime, kid-facing sync UI, and any new child data.

### Acceptance
- `tests/syncPayload.test.ts`:
  - The keys equal the allowlist.
  - `activity` text and `ageBand` are dropped.
  - A bad nickname or student code is rejected.
- `tests/syncMerge.test.ts`:
  - Commutative and idempotent.
  - A teacher's move wins when `moved_at` is newer.
  - G-counter sums.
- `supabase db reset` applies cleanly, and `supabase/tests/rls.sql` shows that class A cannot read class B.
- With no env vars, there is no sync UI and no Supabase requests from kid screens, which the reviewer checks in the network tab.
- Anything other than DELETE does not delete, and `/dev` redirects in production.

**Kid-suitability checks:**
- Kids never see sync state.
- The reviewer reads the migration line by line against the privacy rule.

---

## 9. Cut or simplify (slop removal)

| Cut | Why | Who |
|---|---|---|
| The four home activity tiles | All open the same intro, and Build It's star is wired to trace. Fake buttons. | WS2 |
| White rounded cards with soft shadows everywhere, the pastel sky gradient, glossy highlights on badges, Fredoka | Generic "AI app" look. Replaced by the cut-paper system. | WS2 |
| Emoji as illustration: tier friends 👾🐰🐶, props, 🏆 ❤️ 👄 📖 in chrome, vocabulary in L1 to L20 | Inconsistent, renders as blank boxes on older devices, reads as generic. Replaced by custom SVG. | WS2 |
| Ambient loops: chip wiggle, Continue pulse, Pip sway, sun spin, clouds, sparkles, the badge bob, the home stop pulse | Motion without purpose, overstimulating, costs CPU. | WS2 |
| The full-screen green `SuccessFlash` and the "cha-ching" | Overstimulating, and a payout cue. | WS2, WS3 |
| "Welcome to {habitat}" | Announces something that does not exist. | WS2 |
| Numeric countdowns and numbered path stops | Meaningless to a 4-year-old, and clash with "no numeric levels". | WS2, WS5 |
| The Purdue logo and credit on the kid welcome screen | An unapproved brand imitation. Kept in the grown-ups footer pending approval. | WS2 |
| Dead `PurdueStamp` and `StepDots` | Dead code. | WS2 (cleanup PR) |
| "I read it!" on heart words and sentences | Self-report counted as mastery. | WS5 |
| Done-screen "My sounds" and the fixed 3 stars | Too many choices, and the stars were a lie. | WS5 |
| Trace in non-letter lessons, and sound rounds in rule and review lessons | Busywork. | WS1 follow-up |
| Press-and-hold gate | Kids can hold a button. | WS4 |
| Mac-only speech helper (port 8082, `tts-server.mjs`) | Cannot exist in production. Replaced by clips. | WS3 |
| "Demo Mode" badge, the dev button outside `__DEV__` | Leftover scaffolding. | WS6 |
| Initials as student IDs | Identifying. Digits only. | WS4, WS5 |
| Printed mouth-cue text | Pre-readers cannot read it. Becomes a spoken icon. | WS5 |

**Do not add** in this iteration: new game types beyond Read It, streaks, leaderboards, parent accounts, or a store. Anything else needs the architect's sign-off.

---

## 10. Open items for the team (not engineer tasks)

1. **Record the roughly 44 phoneme clips** per `docs/AUDIO_RECORDING_GUIDE.md`, L1 to L8 first. **Until L1 to L41 have recorded phonemes, children use the app only with an adult nearby.** TTS cannot produce clean /b/, /t/ or /æ/.
2. **Teacher review** of every kid tip, intro line and the vocabulary art gallery (`/dev/art`).
3. **Confirm the Purdue EPICS logo asset** (amendment F).
4. **The user decides** whether to add `npm run audio:build` and `npm run art:coverage` to the command list in `CLAUDE.md`. Agents do not edit it.
5. **Forward section 2.1** to the running WS1 builder, and assign its follow-up PR.
