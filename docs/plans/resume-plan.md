# Resume plan (orchestrator)

User instruction (2026-11-18): run agents at **medium** reasoning effort. Resumed agents keep their old effort,
so in-flight work is handed to FRESH agents spawned with effort: "medium", model opus, pointed at the existing
worktree/branch + this file + handoffs.md. Keep at most 4 concurrent to stay under the 5h usage limit.

Worktrees: /Users/rajeshiyer_1/lit-labs-wt/ws{1..5}; plan + audit copied into each docs/ (untracked, never commit).
Main checkout plan: /Users/rajeshiyer_1/literacy-learning-app-/docs/plans/next-iteration.md
Audit: /Users/rajeshiyer_1/literacy-learning-app-/docs/audits/child-suitability-audit.md
Handoffs: scratchpad/handoffs.md (copy into worktree docs/plans/handoffs.md when relevant)

## State at 08:42 Nov 18 (all agents stopped by usage limit, resets 12pm)
- WS1 (feature/curriculum-correctness -> feature/curriculum-pedagogy): BUILD DONE. Reviews (code + pedagogy) were cut off; re-run fresh.
- WS2 (feature/ws2-visual-identity): 2 commits (contract, zoo/reader animal art + dev gallery). Large UNCOMMITTED work: word art src/art/words/*, art-coverage script, tokens, cut.tsx. Was fixing marigold focus stroke contrast. Continue: commit, then screens.
- WS3 (feature/ws3-audio): BUILD DONE (4 commits). Clips 34.5MB NOT committed. Reviews not started.
- WS4 (feature/ws4-kid-flow): build done, applying review fix list (12 items, see below) — UNCOMMITTED changes in Gate, placement, add-reader, copy, new platform/keys(.web).ts. Was rewriting placement tests.
- WS5 (feature/ws5-learning-engine): 2 commits (contract v2, lesson plan). Continue rest of WS5 scope + handoffs WS5 items.
- WS6: not started (branch does not exist yet). Owns grownups.tsx, dev.tsx, src/lib/supabase.ts (untracked in main checkout; copy it), sync, supabase/. Review feature/supabase-db branch.

## WS4 fix list (sent to builder)
1 clamp gate lock to now+30s; 2 countdown tick re-render; 3 RNTL gate persist test; 4 gate question in words
(e.g. "forty-seven plus eight") / multiplication in words; 5 keyboard digits+Backspace+Enter on web, big icon
Back/X, backdrop close, Pip re-says prompt on close, restart icon only after star; 6 normalize student numbers
("1" == "001"); 7 add-reader: 4 distinct animals per batch, tint by adjective, fix copy; 8 station 3 = oral
blending (sounds only -> tap picture), unambiguous Emoji<=13 sets (cat/hat/bat/rat, man/map/can/cap), real hasArt
test; 9 thresholds 4-of-5 with early termination; 10 ignore taps until prompt starts (~1.2s fallback);
11 idle re-prompt ~8s; 12 foils sharing first+last letter (car/cur/cat/care), drop "slap" and plural pictures.
Leave calm call sites (WS2/WS5), fake-completion migration (WS5), calmForYoung toggle (WS6). Soften add-reader calm sentence.

## Queue after resumption
1. Fresh medium agents: WS2 continue, WS4 finish fixes, WS5 continue, WS1 combined review (code + pedagogy in one agent OK? user asked for separate review + kid-suitability agents: keep two, but they can run after).
2. Then: WS1 reviews, WS3 reviews, WS6 build.
3. Merge order per plan: WS1 -> WS2 -> WS3 -> WS4 -> WS5 -> WS6 (check plan section 1.1 for exact order). Run typecheck+test+build:web after each merge. Never push without asking.
