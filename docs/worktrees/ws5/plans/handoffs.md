# Cross-workstream handoffs (orchestrator notes)

## For WS5 (learning engine), from WS4 builder + WS4 code review
- Add `skipped: number[]` to Profile; placement already writes it at runtime. Then tighten WS4's `PlacementWrite` to `Pick<Profile, ...>`.
- v2 migrate: preserve an existing `skipped` array, do not reset it to [].
- v2 migrate: repair old fake completions. For each `n < placementLesson` in `completed` with no `lessonDates[n]`, move it from completed to skipped.
- profiles.ts must NOT import settings.ts (settings already imports profiles).
- Replace the auto "S001" default code in profiles.ts with the digits-only scheme (normalized, e.g. String(Number(digits))).
- Switch games.tsx and Tracer.tsx to `useCalm()` / `calmFor` from src/store/settings.ts.

## For WS2 (visual identity)
- Use WS4's `useCalm()` (settings.ts); do not write a second one. kit.tsx, feedback.tsx, home.tsx, levelup.
- Art needed for placement station 3: map man mop cap pan pin fin pig can fan.
- Expose `identity.pictureKey`; WS4's `pictureKeyOf` in add-reader should switch to it.

## For WS6 (grown-ups)
- Add a toggle for `calmForYoung`; make the "Calm mode" switch reflect the effective calm state.
- The grown-ups "Save ID" field (cleanCode, grownups.tsx:161) must enforce the digits-only normalized student number.
- Sync keys on code: normalized numeric codes only.

## From WS1 builder (left alone, outside WS1 ownership)
- WS5: L1 "This is a." reads as an article; games.tsx segments words at runtime without taught-set knowledge (use WS1 `phonemes` on blend/Read It rounds instead); heart note shows only first mapping; 2-heart UI cap; consume HeartWord.kidTip (never teacherNote) for kids.
- WS4: placement still uses "slap" and plural pictures.
- WS3: /ă/ "aah" TTS quality; "eyeld"-style stand-ins; combined phoneme entries have empty `file`.
- WS1 follow-up candidates: Build It c vs k spelling rule; visualCue teacher notation; open-syllable multisyllable words lack blend phonemes; L1 sole distractor "m"; L119 phonemeIds concatenation.

## From WS3 builder
- WS1: `audio:check` lists ~38 phoneme ids used in lessons with no phoneme-table entry (e.g. /ŋ/, /yū/, /əl/). Batch with WS1 review fixes.
- WS5 + WS2: code-built lines (lesson intro, home "4 more..." line) go to speech; convert them to Item lists (phonemeItem, wordItem, copy lines) so they play from clips.
- WS2: usePipFrames frame timer still runs (perf).
- Size: local clip set 34.5MB vs 15MB budget; {word}/{letter} template expansions are 18.8MB. Not committed. Decision pending (user): provider, encoding, template expansion.
- iPad Safari unlock/interruption untested on device.

## From WS1 code review (09:00 Nov 18)
- WS3: treat an empty PHONEME_INFO `file` as "no clip, use TTS" (54 chunk entries currently have file:""; they collide at `ph/`). WS1 will also fix on its side.
- WS2 + WS5: kid word wall and any kid-facing word lists must read `kidWords ?? decodableWords` (main's app/sounds.tsx:24 shows ma, mam, tat, sod, scat, frisk, feud...).
- WS3's "~38 missing phoneme ids" were measured on main data; on WS1 data only /an/ and /am/ remain (WS1 fixing).
