# Worktree consolidation

This update combines the curriculum/pedagogy, visual identity, audio, kid flow,
learning engine, and Supabase database branches with their local edits.
Original worktrees were left unchanged. Distinct WS5 handoff notes are preserved
under `docs/worktrees/ws5/plans/handoffs.md`.

The integration keeps the new paper UI and fonts, offline audio registration,
and cloud sync startup together. Cloud-restored profiles pass through the v2
profile migration before the learning engine uses them. The alligator picture
required by the revised early curriculum is included. Generated local audio
assets are included at the repository owner's request.

## Existing limitations

The database branch implements its existing schema, not the full future WS6 plan.
Per-item review history, skipped lessons, lesson attempts and local lesson resume
are not yet synchronized across devices. Restored profiles initialize the new
local learning fields safely. See `docs/SUPABASE.md` and the next-iteration plan.

The included phoneme clips are machine placeholders, not reviewed human
recordings. Audio checks report remaining missing clips and use device speech
where needed. Live database RLS tests require a configured Supabase database;
no live database was changed during consolidation.
