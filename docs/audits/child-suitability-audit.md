# Child-suitability audit: Lit Labs (ages 4 to 7, unassisted)

Date: 2026-11-17. Read-only audit. Scope: `app/*`, `src/components/*`, `src/lib/{copy,audio,curriculum,progression}`, `src/store/*`, generated `src/data/*.json`, `data/overrides/*`.

**Health:** `npm run typecheck` clean, `npm test` 73/73 pass, `npm run build:web` exports. I checked it in Chrome at 1366x768 (web dev server). Things I saw live: identical profile avatars, the "Which picture is sass?" prompt with no pictures, and the c/k contradiction. I could not test portrait layout because the browser window would not resize.

**Bottom line:** The app looks good and the copy is warm. But the core teaching content has errors a child cannot work around: wrong or garbled phoneme audio, answer keys that mark correct answers wrong, and a placement that skips children past decoding. Fix the P0s before any child uses it unassisted.

---

## P0: harmful or broken for kids

### P0-1. Phoneme audio is wrong, garbled, or letter names, and production has no fallback
- Every phoneme is device TTS. No recorded clips exist (no audio in `assets/`). `audio.ts:7-8` and `:120` are still TODOs. Amendments section F said to record lessons 1 to 8 first, and that has not been done.
- The short-a stand-in is `"aah, as in apple"` (`phonemes.ts:28`). "aah" is /ɑ/ as in "father", not /æ/.
- `soundItOut()` (`audio.ts:176-182`) calls `phonemeText()`, which returns the whole `sayAs` string. So every sound-it-out of a short-vowel word plays "cat... kuh... **aah, as in apple**... tuh... cat". The keyword lands in the middle of the blend and breaks the model the child is meant to copy. The same thing happens on Build It tile taps (`games.tsx:180`) and hints (`:171`).
- Phonemes missing from `PHONEME_INFO` fall back to stripping slashes and diacritics (`audio.ts:170-173`). That yields letter names or junk in the intro line (`lesson/[n].tsx:81`) for about 45 lessons. Examples, taken from the live strings:
  - L25: "It says r in blends"
  - L42: "It says f l s z" (letter names)
  - L50: "w f"
  - L51: "It says ŋ"
  - L64: "ed d t"
  - L75: "əl"
  - L94: "e, o"
  - L107/108: "It says 1-1-1 doubling"
  - L118: "sh k n g + silent t"
- Some intros teach the wrong sound:
  - L89 (book vowel) says "oo, as in moon".
  - L90 (moon) says "you".
  - L46 and L47 (voiced and unvoiced th) both say "thhh".
- `"This is a."` (L1 intro) is read by TTS as the article "uh".
- The audio backup is a Mac-only helper on `hostname:8082` (`audio.ts:126`). When Chrome's speech stalls on a deployed Chromebook (the README describes this failure), the app goes silent. For a pre-reader, a silent app cannot be used.
- **Fix:**
  - Record roughly 44 phoneme clips (stops clipped, no schwa) and play them by `PhonemeInfo.file`. Use TTS only for whole words and sentences.
  - Separate `sayAs` (sound only) from `keyword`, and never put the keyword inside `soundItOut`.
  - Add a build-time check in `validate-data.ts` that fails if any `lesson.phoneme` or round phoneme lacks a clip.
  - Ship pre-generated MP3s for all Pip lines as the production fallback.

### P0-2. Answer keys mark correct answers wrong, and Pip contradicts itself
In Hear It sound rounds, one sound is often shared by several options, but only one is accepted. These are from the `lessonGames.json` soundRounds:

| Lesson(s) | Phoneme | Options |
|---|---|---|
| 22 | /k/ | k, c |
| 44, 59, 110, 117 | /k/ | c, k, ck |
| 81, 82 | /er/ | ir, er, ur |
| 84, 88 | /ā/ | ai, ay |
| 85 | /ē/ | ee, ea, ey |
| 86 | /ō/ | oa, ow, oe |
| 87 | /ī/ | ie, igh |
| 95 | /oi/ | oi, oy |
| 111, 121 | /er/ | ar or or vs er |

Some keys are simply wrong:
- L79: phoneme /ar/ is keyed to "or", with "ar" as a distractor.
- L118: /sh/ is keyed to "ch", with "sh" as a distractor. "gn" is also keyed to /sh/.
- L119: tion and sion are swapped (/zhən/ keyed to "tion").

Seen live on L22: a child taps **c** and hears "Hmm, that one says kuh. Listen again: kuh." (`games.tsx:122`). That punishes correct knowledge and teaches that the app is arbitrary.
- **Fix:** In `build-curriculum.ts`, reject any distractor whose default phoneme equals the target phoneme, and reject any round where the correct grapheme's phoneme does not match `phoneme`. Add both as `data:validate` failures. For multi-spelling lessons, change the task to "tap all that say /ā/".

### P0-3. Placement puts non-readers far past decoding
- Word items show an emoji when one exists (`placement.tsx:70`). In stations 5 to 10 the answer is often the only picture, or one of two, so a child can answer by picture recognition alone:
  - Only the answer has a picture: bed, chick, cake, bike, bone, bird, rain, tree.
  - Easy picture contrasts: ship🚢 vs chip🍟, car🚗 vs cat🐱, boat⛵ vs bat🦇.
- Plural items are unanswerable by picture: cups and cup are both 🥤, hens and hen are both 🐔 (`data/overrides/pictures.json:15-16,22-23`).
- A child who knows letter sounds but cannot decode passes every word station and lands at **lesson 98** (`placement.ts:23`).
- Chance alone is also high. Pass needs 2 of 3 (`placement.tsx:37`): 15.6% on the 4-option station, 25.9% on each 3-option station.
- On placement, every earlier lesson is marked completed (`placement.tsx:44`). My Sounds then tells the child they "know" sounds that were never taught (`sounds.tsx:21-24`), and the parent dashboard says the same (`grownups.tsx:73`).
- **Fix:**
  - Never show pictures on word-reading items.
  - Use 4 options and require 3 of 3 (or 4 of 5) to pass.
  - Stop at the first failure and place one station back.
  - Do not write placed lessons into `completed`. Store `placementLesson` separately and exclude those lessons from My Sounds and the dashboard.

### P0-4. Pre-readers cannot find their own profile on a shared device
- Profile cards show the tier avatar plus the nickname as text (`index.tsx:38-46`, `kit.tsx:269`). Every child in the same tier gets the **same** picture. Seen live: three cards all showed the bunny, including "Sunny Otter 27".
- Pip says "Tap your picture to play!" (`index.tsx:21`), but nobody has their own picture. The design doc's "picture password" was never built.
- At a club with shared Chromebooks, children will play on each other's profiles and corrupt each other's progress and teacher data.
- **Fix:** At add-reader time, give each child a unique picture plus color (an animal from the nickname, such as an otter for "Sunny Otter"). Show it large on the card, keep the tier badge small, and optionally add a 2-picture password.

### P0-5. Content unsuitable for young children
- `match` → 🧨 dynamite/firecracker (`pictures.json:118`).
- `knife` → 🔪 (`:191`).
- **"kidnap"** is a decodable word (L66, `lessons.json:2200`) and a blend-round distractor (L108, `lessonGames.json:9897`).
- Also present: "sass" (L3 blend target, L22 distractor), "fat" as a Build It target (L7), "slap" (L92/L99 distractors), "jab" (L120), "spit", "witch".
- **Fix:** Add a blocklist to `build-curriculum.ts` that drops these from kid-facing rounds (they can stay in the teacher view), swap `match` for a non-fire image, and review all 208 emoji with a teacher.

---

## P1: significantly hurts learning or usability

### P1-1. The "blend" task does not require blending
- `soundItOut` says the **whole word first** (`audio.ts:178`), then the sounds, then the word again. The answer is given before the child blends.
- 124 of 127 blend rounds have no pictures (only 3 are fully pictured). Pip's bubble still says "Which picture is sass?" (`games.tsx:101`; seen live with the cards mass, sass, mam).
- Each card shows a speaker icon (`games.tsx:143`), which invites a tap to listen. But a tap **commits an answer** (`:136`), so exploring counts as a miss.
- A miss only repeats the whole word (`:123`).
- **Fix:**
  - Say the sounds only ("/s/ /a/ /t/... what word?"), then reveal the word after the child answers.
  - Use picture options for pre-readers. Where no picture exists, use a separate listen button and a separate select action.
  - On a miss, re-segment slowly and highlight the first sound.

### P1-2. Feedback cancels itself, and exploring is punished
- In Build It and Word Bubbles, tapping a tile says its sound or word (`games.tsx:180`, `:325`). On a wrong tile, `talk()` runs straight after that, and `say()` → `stopAll()` cuts the sound off, so the child never hears what they picked.
- There is no way to hear a tile without it counting as an answer.
- **Fix:** Queue the tile's sound before the feedback line instead of replacing it. Add drag-to-place, or make the first tap "hear" and the second tap "place".

### P1-3. No mastery check, and very little practice
- Every activity can be brute-forced:
  - Wrong options can be tapped until the right one glows (`games.tsx:133`).
  - The trace "Done" button unlocks at 60% (`Tracer.tsx:247`).
  - Heart words and sentences pass on the child's own "I read it!" (`games.tsx:292`, `:377`).
- `completeLesson` always advances (`profiles.ts:109`), and the done screen always shows 3 stars (`lesson/[n].tsx:141`).
- One lesson is 2 sound rounds, 1 blend, 1 trace and 1 build (`data/overrides/lesson-length.json`). That is too few items for any skill to stick, and there is no review of earlier lessons outside the scheduled review lessons.
- **Fix:**
  - Gate the "next lesson" on first-try accuracy of at least 80%. Otherwise repeat the lesson with new items.
  - Add a 3-item warm-up drawn from the previous 3 to 5 lessons.
  - Use 4 to 5 blend items and 2 to 3 build words, and keep total time under 8 minutes by trimming the intro.
  - Give stars for first-try performance, never fewer than 1.

### P1-4. Teacher data is inflated
- Handwriting is always recorded as first-try (`Tracer.tsx:116`).
- Heart words are always first-try (`games.tsx:293`).
- Picture Tap never records misses (`games.tsx:405`).
- So "Right on the first try" and the "Needs a boost" flag (`grownups.tsx:220`) cannot be trusted.
- **Fix:** Record real first-try results everywhere and mark self-reported skills as "self-check" in the dashboard.

### P1-5. Heart words: some dropped, jargon shown, key point not spoken
- `hearts.slice(0, 2)` (`lesson/[n].tsx:43`) means **so, should, here and brother are never taught** (lessons 24, 32, 34 and 58 each introduce 3).
- Pip's bubble shows teacher notes to the child, such as "n, d not yet taught" for "and" (`games.tsx:31`, `:270`).
- The spoken line never says what the tricky part sounds like. Only the text does ("e says uh").
- **Fix:**
  - Carry extra heart words into the next lesson, or allow 3.
  - Write a kid-facing `heartTip` per word in `data/overrides`.
  - Speak "In *the*, the e says /ŭ/."
  - Replace "I read it!" with a check: hear the word, then tap it among 3.

### P1-6. Home activity tiles are fake
- Hear It, Trace It, Build It and Word Bubbles all go to `/lesson/${lessonN}` from the intro (`home.tsx:15-20`, `:134`).
- Build It's star is tied to "trace" (`:18`).
- A child who taps "Word Bubbles" gets the letter intro.
- **Fix:** Deep-link each tile to its step (`/lesson/n?step=bubbles`) or remove the tiles.

### P1-7. The grown-up gate is easy to pass, and grown-up actions are reachable by kids
- A child can easily hold a button for 3 seconds, and the filling bar rewards holding (`Gate.tsx:24`).
- The math alternative has 3 options and unlimited retries, because a wrong answer just closes the gate (`Gate.tsx:11`, `:52`).
- Behind the gate: delete a reader in 2 taps (`grownups.tsx:166`), jump to any lesson, mute all sound, and the dev list of all lessons.
- Placement's "Start from the beginning" is **ungated** and sits bottom-right, exactly where kids are trained to tap Continue (`placement.tsx:77-81`).
- **Fix:**
  - Use a typed answer (for example "type 47 + 8" or "type the number in words") with a short lockout after a miss.
  - Move "Start from the beginning" behind the gate.
  - Require typing DELETE to delete a reader.

### P1-8. Curriculum metadata is read aloud to kids
- Tapping a friend in My Zoo says "...helped you with digraphs & flsz spelling rule" or "morphology, affixes & multisyllabic decoding" (`zoo.tsx:34`, using `literacyStage`).
- The Level-Up line says "Welcome to Bunny Burrow!", but no habitat is ever shown (`levelup/[tier].tsx:23`). The feature is half-finished.
- **Fix:** Add a kid line per tier in `avatars` overrides (for example "Bunny helped you hop through your first words!") and either show a habitat scene or drop the line.

### P1-9. Text-only buttons that are not spoken
These have a label and an icon, but nothing tells a pre-reader what they do:
- "Flip it / Show the word / I read it!" (`games.tsx:291-292`)
- "Read it to me / I read it!" (`:376-377`)
- "Hear it / Clear / Done" (`Tracer.tsx:245-247`)
- The lesson-done trio "Play again / My sounds / Back to the path" (`lesson/[n].tsx:147-149`)
- "Show a grown-up! / Play" (`sounds.tsx:87-89`)
- "Let's go!", and "Start playing" in placement

Two lesson-done buttons have similar icons, and "Play again" restarts the whole lesson.
- **Fix:** Pip names the choices when they appear ("Tap the green check when you read it"). Use distinct, large icons, and drop to 2 choices on the done screen.

### P1-10. Curriculum generation errors
- **Untaught distractors:**
  - L20/L21 sound rounds use "er", "est" and "un", which are taught at L80 or later.
  - L3 splits "sass" into an "ss" tile before ss is taught, because `segment()` is called without `taught` (`games.tsx:100`).
- **Rounds that skip the lesson's target:**
  - L7 (f) blend round is map/sap/mam, with no f.
  - L2/L3 build word is "am", with no s in L3.
- **Wrong or confusing pictures:**
  - moth→🦋 butterfly
  - cage→🪤 mousetrap
  - napkin→🧻 toilet roll
  - plum→🫐 blueberries
  - mop→🧹 broom
  - chip→🍟 fries
  - wig→💇 haircut
  - mud→🟤 brown dot
  - jump→🦘 kangaroo
  - path→🛤️ railway
  - bench→🪑 chair
- **Duplicate pictures:** log/stump, cube/ice, toe/feet/foot, night/moon (`pictures.json`).
- **Blank boxes on older devices:** 🪭🪽🪺🫏🪈🛝🫙 are Unicode 14/15 and show as empty boxes on older iPadOS and ChromeOS.
- **Fix:**
  - Pass `taught` into `segment` at runtime.
  - Validate that distractors come only from taught graphemes and that targets contain the lesson grapheme.
  - Replace emoji with a vetted illustration set, or at least keep to Unicode 13 or earlier and run a duplicate check in `data:validate`.

---

## P2: polish

1. **Too much stimulation:**
   - Constant motion: the game chip wiggles (`kit.tsx:168`), Continue pulses (`:181`), Pip sways and hops on every line (`:437-448`), the current stop pulses (`home.tsx:40`), clouds drift.
   - Every correct answer plays a full-screen green flash plus a "cha-ching" cash-register sound (`feedback.tsx:13`, `sfx.web.ts:67`). A cash register is a payout/gambling cue.
   - Calm mode is off by default.
   - **Fix:** Use a chime instead, keep the flash to the card, stop loops after 3 cycles, and default calm mode on for ages 4 and 5.
2. **Numbers and distances for 4-year-olds:**
   - "4 more to meet Phonics Puppy" (`home.tsx:36`); tier 9 says "31 more".
   - Future path stops show numbers 1 to 6 that shift as the window moves (`home.tsx:110`).
   - **Fix:** Show "almost there" pictures and use no numbers.
3. **No idle re-prompt.** A child who freezes gets silence forever. **Fix:** Re-say the instruction after about 8 seconds of no input, then pulse the correct option after about 20 seconds.
4. **Landscape only, no guard.**
   - `paddingLeft: 480*s` throughout, and `useScale` floors at 0.55 (`kit.tsx:16`), so portrait iPads will crowd Pip into the activity area.
   - **Fix:** Show a "turn me sideways" screen when the height is greater than the width.
5. **Word Bubbles read-along timing.** The highlight runs at a fixed 480 ms per word (`games.tsx:319`) and drifts from the voice. **Fix:** Use TTS boundary events, or use clip timings.
6. **My Sounds content:**
   - Lowercases names ("sam", "pam") and lists non-words and unsuitable words ("mam", "sass", later "kidnap") as "Words I can read" (`sounds.tsx:24`).
   - **Fix:** Filter to vetted, pictured, common words.
7. **Leftover and placeholder ("slop") items:**
   - A "Demo Mode" badge and an "All 128 lessons (dev)" button in the parent Settings (`grownups.tsx:278`, `:300`).
   - `/dev` can be opened by URL without the gate.
   - The Purdue "logo" is a hand-made text lockup imitating the brand on the kid welcome screen (`PurdueLogo.tsx:15-21`). Confirm brand approval or hide it.
   - `TIER_EMOJI` uses 👾 (an alien) for the Scribbler, and 🎓 appears twice (`kit.tsx:269-270`).
   - The visuals (sky, candy colors, rainbow title) drift from `DESIGN_LANGUAGE.md` (cream paper, calm surfaces).
8. **Leaving a lesson.** The home button exits with no confirm, and the lesson restarts from the intro next time (`lesson/[n].tsx:101`). **Fix:** Resume at the last step.
9. **Mouth-cue text shown to kids.** "👄 Back of your tongue lifts" is printed under the letter (`lesson/[n].tsx:122`). That is fine if it is spoken, but use a mouth picture instead.
10. **Privacy:**
    - Student ID accepts **initials** (`add-reader.tsx:35`). Initials plus class make a child identifiable. Allow numbers only.
    - Nothing syncs today. `src/lib/supabase.ts` (untracked) is unused.
    - When sync is added, exclude `nickname`, `code`, `activity.text` and `ageBand` from synced tables, or document that they are pseudonymous.
    - No external links are reachable from kid screens.

---

## Working well (keep)
- Pip copy follows the rules. A grep for wrong/no/bad/fail/incorrect in kid strings is clean, and the only en-dash is on a grown-up screen (`grownups.tsx:62`). Try-again uses amber and a wobble, never red.
- Kids never see XP or numeric levels.
- No timers or time pressure. No purchases or other dark patterns.
- The Hear It miss line contrasts the two sounds ("that one says X, listen for Y"), which is the right idea.
- Tracing enforces the start dot and direction, tracks one finger only, adapts tolerance by age, and has an idle demo.
- Touch targets are mostly 64 px or more at Chromebook scale.
- Generated nicknames, no free-text child data, and no external links in kid mode.
- Lesson length is about 6 to 8 interactions, which suits a 5 to 8 minute attention span once practice density is fixed (see P1-3).
