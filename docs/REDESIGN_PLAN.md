# ReadNest Redesign Plan (Phase 0)

Status: **draft, waiting for approval.** No feature code is written for this plan yet.
Source brief: `readnest_redesign_prompt.md` (Nov 8, 2026). This plan adapts it to the repo it is actually running in.

---

## 1. Current-state audit

### 1.1 Which app is this?
The brief describes `github.com/kamble2/Literacy-Learning-App` with a `web/` (React + Vite) folder and a `MyApp/` (Expo) folder. **This repo is different:** `naks123/literacy-learning-app-` is a single Expo + expo-router + TypeScript app, web-first (Chromebook Chrome, iPad Safari). There is no `web/` or `MyApp/` folder. Everything below targets this Expo app.

> **Question 1:** Is this repo the one the team will ship, or should this work be ported to `kamble2/Literacy-Learning-App`?

The app is branded "Lit Labs" through `EXPO_PUBLIC_APP_NAME`. Renaming it to **ReadNest** is a one-line env change plus copy updates.

### 1.2 Backend and data
- **The brief says Firebase. This repo has no Firebase.** `@supabase/supabase-js` is installed and `.env.example` has Supabase keys, but **no code calls Supabase**.
- All data lives on the device: Zustand stores persisted to AsyncStorage (`src/store/profiles.ts`, `src/store/settings.ts`), which means browser localStorage on web.
- So today, a teacher only sees readers on the same device. Nothing syncs.
- Per the brief, **I will not wire up or migrate a backend without approval.** The plan below builds an event log locally with a sync queue that can point at Supabase later (Question 2).

### 1.3 What is implemented
| Area | State | Where |
|---|---|---|
| Curriculum (128 UFLI lessons, graphemes, words, sentences, heart words, 9 animal tiers) | Done, generated from the spreadsheet | `scripts/build-curriculum.ts` → `src/data/*.json` |
| Diagnostic (placement, 10 stations) | Done | `app/placement.tsx`, `src/lib/progression/placement.ts` |
| Letter Sounds (Hear It) | Done | `src/components/games.tsx` `HearIt` |
| Letter Tracing | Done (lowercase a to z) | `Tracer`, `src/lib/curriculum/strokes.ts` |
| Picture Match | Done | `PictureTap` |
| Word Builder (Build It) | Done | `BuildIt` |
| Sentence Builder (Word Bubbles) | Done | `Bubbles` |
| Heart word cards | Done | `HeartCard` |
| Guide character (Pip) | Done: SVG, blinks, talks, waves, hops | `src/components/kit.tsx` |
| Animal levels, no numbers shown to kids | Done | `AvatarBadge`, `app/zoo.tsx` |
| Kid dashboard + "Show a grown-up!" | First version | `app/sounds.tsx` |
| Teacher view: roster, per-student stats, set lesson, CSV | First version, device-only | `app/grownups.tsx` |
| Anonymous student ID (number or initials) | Done | `app/add-reader.tsx` |
| Grown-up gate (3-second hold + math) | Done | `src/components/Gate.tsx` |
| Calm mode (less motion) | Manual setting only; ignores the OS reduced-motion setting | `src/store/settings.ts` |

### 1.4 Gaps against the brief
1. **Voice:** all speech is live device TTS (Web Speech API on web, expo-speech on native). A local Mac `say` helper is a dev-only backup. There are no recorded phoneme clips and no audio manifest. Phonemes are spoken as text stand-ins ("aah, as in apple"), which adds the "uh" problem the brief warns about.
2. **Praise lines** are hard-coded inside each game. There is little variety and no single place to edit them.
3. **Lesson length:** recently capped to about 5 steps, but the cap is hard-coded in `app/lesson/[n].tsx`. It is not one config value, and lessons have no warm-up / practice / check structure.
4. **Progress tracking is counters, not an event log.** `Profile.skills` stores totals of attempts and first tries per skill. There are no timestamps per attempt, no response times, no session IDs, and no per-grapheme history. **Mastery is not defined at all:** "sounds learned" today just means "a lesson with this grapheme was finished."
5. **Days played** exists (`daysPlayed: string[]`), but it is only written by some code paths, and there is no streak or calendar view.
6. **Level changes are not audited.** `moveLesson` overwrites progress and records nothing about who changed it or when.
7. **Teacher login:** there is only a grown-up gate. There is no teacher account and no class concept.
8. **Offline / sync:** not needed today because nothing syncs. Will be needed once a backend exists.
9. **Reduced motion:** the OS setting is not respected, only the in-app Calm mode.
10. **Dead code:** `app/dev.tsx` (dev lesson list), the `StepDots` component (unused), `xp.ts` XP math (kids never see XP; grown-ups saw it until the last pass), and `docs/BUILD_PROMPT.md` is referenced in `CLAUDE.md` but missing from the repo.
11. **No tests** for days played or mastery (the current tests cover placement, segmenting and XP).
12. **Reanimated is installed but unused.** All motion uses the core `Animated` API. Lottie is not installed.

---

## 2. Patterns to borrow

Research note: web sources were good for Khan Academy Kids, Duolingo ABC, Teach Your Monster to Read, Reading Eggs and HOMER, and thin for Starfall, Lingokids and Endless Alphabet. Items marked *(general knowledge)* come from familiarity with the apps, not from a source found this session. They should be checked hands-on before we copy them closely.

| Pattern | From | How we use it |
|---|---|---|
| One expressive guide who celebrates success (jumps, raises hands) and models thinking when a kid struggles (paw to chin), never scolds | Khan Academy Kids (Kodi) | Pip already has cheer / think / point moods. Add a fixed mapping: correct → cheer, first miss → think + hint, second miss → point at the answer. |
| Language-free right/wrong sounds: cheerful "ding" vs gentle "bong" | Khan Academy Kids | Keep the procedural sounds; soften the retry sound so it never sounds like a buzzer. |
| Text read aloud with each word highlighted as it is read | Khan Academy Kids | Word Bubbles already highlights words in karaoke style. Use the same component on the kid dashboard and the brag card. |
| Audio prompts spaced out, not stacked | Khan Academy Kids | One audio queue (we have this). Add a minimum gap and stop overlapping replays. |
| Every instruction and all feedback said aloud | Duolingo ABC | Already a rule. Enforce it with a lint-style test: every kid screen must call `say` on mount and show the replay button. |
| Bite-sized lessons ending in a clear reward (a star per lesson) | Duolingo ABC | 3 to 4 activities, then a "You did it!" screen with stars and confetti. |
| Unlimited retries; a miss costs nothing permanent | Duolingo ABC (hearts refill) | We skip hearts entirely, so a miss never takes anything away. Retries are free; only the first try counts toward mastery. |
| A character the child "teaches" or grows; collectibles (golden eggs, pets) | Teach Your Monster to Read | The animal levels are our version of this. Add a **sticker book** where each mastered sound places a sticker, as the "My Letters" collection. |
| Grown-up dashboard: progress, adjust level, assessment reports | Reading Eggs, HOMER | The teacher roster, per-student mastery grid, manual level set with an audit log, CSV export. |
| Personalized path from an initial assessment | HOMER | Our diagnostic already places kids. Teachers can override it (audited). |
| Very little text; letters animate into words; silly, gentle humor *(general knowledge)* | Endless Alphabet | Word Builder tiles bounce into place and the word is said when complete. |
| Free, simple, click-to-hear everything *(general knowledge)* | Starfall | Tap anything to hear it (already started in the last pass). |
| Parent area behind a gate; bright, rounded, high-saturation style *(general knowledge)* | Lingokids | Keep the grown-up gate. The candy-button style from the last pass already matches. |

What we deliberately **do not** borrow: leaderboards, streak-loss pressure aimed at kids, ads, in-app purchases, microphone or speech recognition (privacy, and it is unreliable for 4-year-olds), and AI-generated adaptive content.

---

## 3. Design system

All of this lives in `src/theme/tokens.ts`, already the single source for tokens. Planned changes:

- **Color:** keep the candy palette (`candy`, `party`, `role`). Add a contrast check script (`npm run tokens:check`) that fails if any text/background pair used for text is below 4.5:1, or 3:1 for text 24px and up. Two current pairs need fixing: white on the green candy (`#22A447`) and white on the red candy. Both will be darkened slightly.
- **Type scale:** Fredoka (UI, rounded) and Andika (reading text, designed for early readers). Use named sizes: `display 64 / title 40 / body 26 / caption 18`, plus the existing reading sizes. Kid screens never go below 22px.
- **Radii and spacing:** keep the existing `radius` and `space` tokens. Add `tap.kidMin = 72` (above the brief's 64px minimum) and `tap.grownMin = 44`.
- **Motion tokens:** `motion.tap = 120ms`, `motion.feedback = 400ms`, `motion.celebrate = 1600ms`, and `motion.maxBlocking = 600ms`. No animation may block input longer than that.
- **Reduced motion:** Calm mode turns on automatically when the OS asks for less motion (`AccessibilityInfo.isReduceMotionEnabled` on native, the `prefers-reduced-motion` setting on web). A grown-up can still change it.
- **Motion library:** move the looping and idle animations to **Reanimated** (already installed; runs off the main thread on native). **Lottie needs approval** (Question 4), since it adds a dependency and needs animation files we don't have yet.

---

## 4. Progress tracking data model

### 4.1 Events (append-only)
```ts
interface AttemptEvent {
  id: string;            // uuid
  studentId: string;     // anonymous ID (teacher-chosen number or initials)
  sessionId: string;     // one per lesson play-through
  at: number;            // epoch ms
  activity: "letterSounds" | "tracing" | "pictureMatch" | "wordBuilder" | "sentenceBuilder" | "heartWord" | "diagnostic";
  lesson: number;        // UFLI lesson 1 to 128
  target: string;        // grapheme ("sh") or word ("ship")
  correct: boolean;
  attempt: number;       // 1 = first try on this item
  responseMs: number;    // from prompt end to tap
}
interface SessionEvent { id: string; studentId: string; lesson: number; startedAt: number; endedAt?: number; completed: boolean }
interface LevelChange { id: string; studentId: string; at: number; from: number; to: number; by: "teacher" | "diagnostic"; note?: string }
```
- Stored locally in an append-only store, kept separate from the profile so the profile stays small. A rolling cap of about 5,000 events per student on device; older ones stay in synced storage once a backend exists.
- **Offline queue:** each event gets `synced: false`. A sync worker flushes the queue when online. It stays disabled until Question 2 is answered.

### 4.2 Derived metrics (pure functions in `src/lib/progress/`, unit tested)
- **Days played:** distinct local dates with at least one `SessionEvent`. A streak counts consecutive play days, skipping weekends by default (classroom use), and is configurable. The teacher sees a calendar heat-strip for the last 8 weeks.
- **Mastery (configurable, documented in code and in the teacher view):**
  ```ts
  export const MASTERY = { window: 4, needCorrect: 3, minSessions: 2, firstTryOnly: true };
  ```
  A target is **mastered** when, looking at its last 4 first-try attempts, at least 3 are correct **and** those attempts span at least 2 different sessions. "In progress" means at least one attempt but not mastered. "Not started" means no attempts.
- **Progress per student:** current lesson (position in the UFLI sequence), mastered / in-progress / not-started counts per grapheme, and first-try accuracy per week (trend line).
- **Stuck flag:** at least 3 sessions on the same lesson without finishing it, or first-try accuracy below 60% over the last 2 sessions, or no play in 7 days. Thresholds are configurable.

### 4.3 Migration
Existing profiles keep their fields. On first launch after the update, `completed` lessons seed nothing into mastery (we have no per-attempt history). New tracking starts that day, and the teacher view says so.

---

## 5. Screens

**Kid (audio-first; every screen speaks on open and has a replay button):**
1. **Welcome / pick me:** tap your animal. The anonymous ID shows small under the animal so the teacher can help.
2. **Home:** the road with today's stop, a giant Play button, Sticker Book, My Zoo. Already close; polish only.
3. **Lesson:** warm-up (1 quick item) → 2 practice activities → check (1 short item) → "You did it!". The number of activities comes from `LESSON.activities` in `src/config/lesson.ts`.
4. **Sticker Book** ("My Letters" / "My Words", replacing the My Sounds page): a sticker for each mastered sound or word, read aloud on tap. No numbers or percentages.
5. **My Zoo:** current animal, the next animal as a silhouette, and an unlock animation when a tier is finished.
6. **Show my grown-up!:** a full-screen card with this week's new stickers, read aloud. It has a print layout. No ID, no names, nothing sent off the device.
7. **Diagnostic:** keep as is, restyle only.

**Teacher (behind the gate now; behind teacher login once there is a backend):**
8. **Roster:** anonymous ID, days played, last active, current animal, mastered count, stuck flag. Includes an "Add student" button and the plain-language note: "Keep your own list of which ID is which child. This app never stores names."
9. **Student detail:** mastery grid across the UFLI graphemes (colored cells), recent sessions, weekly accuracy chart, level-change history.
10. **Set level:** pick a lesson or animal section. Requires a short reason, and the change is logged.
11. **Settings:** voice, calm mode, lesson length (read-only display of the config), and CSV export (roster summary + raw events).

**Removed:** `app/dev.tsx` from production builds (kept behind a dev flag), unused `StepDots`, XP display.

---

## 6. Voice plan
1. **Audio manifest** `data/audio/manifest.json`: an entry for every spoken line, keyed by id → `{ text, file?, kind: "phoneme" | "word" | "line" | "praise" }`. Curriculum words and phonemes are generated by `npm run data:build`. UI lines live in `src/content/lines.ts` so non-coders can edit them.
2. **Playback order:** recorded file if present → pre-generated neural TTS file (rendered offline into `assets/audio/`) → live device TTS as a last resort. Uses `expo-audio`, which is already installed.
3. **Phonemes:** recorded clips only. Until they exist, each phoneme entry is marked `missing`. The app falls back to today's text stand-in, and `npm run audio:report` lists what is still missing. Lessons 1 to 8 (a, m, s, t, p, f, i, n) come first.
4. **Neural TTS rendering:** a script that renders all non-phoneme lines to files with one warm, slower voice. `.env.example` already names ElevenLabs, but **this is a paid service, so it needs approval** (Question 3). A free option is to render with the best local OS voice; it sounds worse but costs nothing.
5. **Praise variety:** a pool of about 15 short praise lines and about 8 gentle retry lines ("Let's try that one again!", "So close! Listen once more."), picked without repeating the last 3. Pip never says "wrong", "no", "bad", "fail" or "incorrect" (a CLAUDE.md rule, enforced by a test).

---

## 7. Phased build order (one commit or PR each, summary after each)
1. **Event log + metrics + tests:** attempt/session/level-change store, the `MASTERY` config, days played, streak, stuck flag. Unit tests for mastery and days played. Games call `logAttempt` instead of `recordItem`. *(This is the main measurable goal, so it goes first.)*
2. **Lesson structure:** `src/config/lesson.ts` with the activity count, and warm-up / practice / check flow. Every session ends on "You did it!".
3. **Voice system:** manifest, `lines.ts`, the praise/retry pools, file-first playback with TTS fallback, the missing-audio report. Phoneme placeholders.
4. **Kid dashboard:** Sticker Book driven by real mastery, the "Show my grown-up!" print card, zoo unlock animation.
5. **Teacher mode:** roster from metrics, student detail with mastery grid and charts, audited level setting, CSV export of summary + raw events.
6. **Design system pass:** contrast script and fixes, type scale, motion tokens, OS reduced motion, move loops to Reanimated.
7. **Polish and cleanup:** remove dead code, empty and loading states, rename to ReadNest, update the README (how to run, where audio goes, how mastery is defined).
8. **(After approval) Sync:** Supabase tables mirroring section 4, offline queue flush, teacher login, class codes.

---

## 8. Questions before I start
1. **Which repo?** This Expo app (`naks123/literacy-learning-app-`) or `kamble2/Literacy-Learning-App` from the brief?
2. **Backend:** the brief says Firebase today, but this repo has none and plans Supabase. OK to build local-first now and add Supabase sync in Phase 8?
3. **Paid voice service:** OK to use ElevenLabs (paid) to render audio files, or should we stay free (local OS voices) until the team decides?
4. **Lottie:** OK to add `lottie-react-native` for unlock and celebration animations? It needs animation files from a designer or a free library.
5. **Rename:** switch the app name to ReadNest now (Phase 7), or keep "Lit Labs"?
6. **Mastery rule:** start with 3 of the last 4 first tries across 2 or more sessions, as the brief suggests?

---

Sources consulted for section 2:
- Khan Academy blog, "Supporting English Language Acquisition with Khan Academy Kids": https://blog.khanacademy.org/supporting-english-language-acquisition-with-khan-academy-kids/
- Khan Academy Kids characters: https://khankids.zendesk.com/hc/en-us/articles/360049358751-Learn-more-about-the-characters-inside-Khan-Academy-Kids
- Khan Academy Kids accessibility statement: https://khankids.zendesk.com/hc/en-us/articles/4914881968283-Our-Accessibility-Statement
- Duolingo ABC App Store listing: https://apps.apple.com/us/app/learn-to-read-duolingo-abc/id1440502568
- Imagination Soup, Duolingo ABC review: https://imaginationsoup.net/duolingo-abc-literacy-app/
- Teach Your Monster, best reading apps: https://www.teachyourmonster.org/blog/best-reading-apps-for-4-5-year-olds
- Brighterly, best reading apps for kids: https://brighterly.com/blog/best-reading-apps-for-kids/
