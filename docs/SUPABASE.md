# Supabase: schema, security and sync

Project ref: `jnrscvccldofaxfgkmdy` (`https://jnrscvccldofaxfgkmdy.supabase.co`).

The app is offline-first. Local Zustand state (persisted with AsyncStorage) is the source of truth. When Supabase is configured **and** a grown-up is signed in, a background engine pushes a copy to the database so a teacher can see every device in one place and move a reader to a new device. With no env vars or no sign-in the app behaves exactly as before.

## 1. Privacy rules (hard requirements)

- No child names, birthdates, photos, audio or free text in any synced table.
- A child is identified only by the teacher-assigned anonymous ID (`Profile.code`, pattern `^[A-Z0-9]{1,8}$`).
- **Never synced:** `Profile.nickname` (stays on the device), `Profile.activity[].text` (free text), the device-local profile id, `Settings.voiceId` (device specific).
- Every text column in the database is locked by a `CHECK` to an enum list or a strict pattern, so free text cannot be stored even by a buggy client.
- The only personal data in Supabase is the adult's sign-in email, held by Supabase Auth (`auth.users`), not in our tables.
- Kids never see XP. `students.xp` exists only for grown-up views.

## 2. Schema

Migration: `supabase/migrations/20261111000000_init.sql`.

Ownership chain: `auth.users` (adult) -> `classes` -> `students` -> progress tables.

| Table | Key | Columns | Notes |
|---|---|---|---|
| `classes` | `id uuid` | `teacher_id uuid` (default `auth.uid()`), `code text` (`^[A-Z0-9]{1,12}$`, default `CLASS1`), `created_at` | `unique (teacher_id, code)`. The app uses one default class per adult for now. |
| `students` | `id uuid` (generated on the client) | `class_id`, `code`, `age_band` (4 to 7 or null), `current_lesson` (1 to 128), `placement_lesson`, `xp`, `created_at`, `updated_at` | One row per reader. |
| `lesson_progress` | `(student_id, lesson)` | `completed bool`, `completed_on date`, `star_hear_it`, `star_trace`, `star_bubbles`, `updated_at` | A row exists for any lesson that is completed or has a star. |
| `skill_mastery` | `(student_id, skill)` | `attempts`, `first_try`, `updated_at` | `skill` is one of the six `Skill` values. |
| `heart_word_reads` | `(student_id, word_id)` | `reads`, `updated_at` | `word_id` matches `^HW-[0-9]{1,4}$`. |
| `play_days` | `(student_id, day)` | | One row per day played. |
| `attempt_events` | `id uuid` (generated on the client) | `student_id`, `occurred_at`, `kind`, `skill`, `game`, `lesson`, `first_try`, `created_at` | Append-only analytics. `kind` is `item`, `game_complete`, `lesson_complete`, `lesson_moved` or `placement`. |
| `teacher_settings` | `teacher_id` | `sound_on`, `slow_voice`, `calm_mode`, `playful_voice`, `updated_at` | Preferences that follow the adult. |
| `student_summary` (view) | | `student_id`, `class_id`, `code`, `current_lesson`, `updated_at`, `lessons_finished`, `days_played`, `last_played`, `attempts`, `first_try` | `security_invoker = true`, so it obeys the caller's RLS. Handy in the SQL editor. |

All child tables use `on delete cascade`, so deleting a student or an account removes everything under it.

## 3. Row level security

- RLS is enabled on every table. All privileges are revoked from `anon` and `public`; only `authenticated` has grants. The publishable key alone reads nothing.
- `classes`, `teacher_settings`: `teacher_id = auth.uid()` for `USING` and `WITH CHECK`.
- `students`: `public.owns_class(class_id)` for both, so a student cannot be created in, or moved into, someone else's class.
- Progress tables: `public.owns_student(student_id)` for both.
- `attempt_events`: select, insert and delete policies only, and no `UPDATE` grant (append-only).
- Supabase grants ALL on new tables and EXECUTE on new functions to `anon` and `authenticated` by default. The migration revokes those first and grants back only select, insert, update and delete, so `TRUNCATE` (which ignores RLS) is never available to app users.
- `owns_class` / `owns_student` are `SECURITY DEFINER`, `STABLE`, `search_path = ''`, executable only by `authenticated`. They only ever answer "does the caller own this id".

`supabase/tests/rls.sql` is a psql script that proves these rules against a local Postgres (two teachers, cross-tenant reads and writes, anon access, CHECK constraints). See section 7.

## 4. Sync design

### 4.1 Rules
1. Local state wins. The engine only **pushes** in the background. It never overwrites local profiles in the background.
2. Pull happens only on an explicit grown-up action: the Classroom tab reads the cloud roster, and "Add to this device" restores a cloud reader as a new local profile. Settings are pulled once at sign-in.
3. Sync only runs when `isSupabaseConfigured` and there is an auth session. Analytics events are queued only while signed in (amendment F: Demo Mode analytics are memory only).
4. Conflict policy: last write wins per student. The expected model is one device per reader at a time.
5. Deleting a reader on the device deletes the cloud student (cascade) at the next sync.

### 4.2 Identity
- The engine assigns each local profile a random UUID (`remoteIds[localProfileId]`) kept in the persisted sync store. That UUID is `students.id`. The local profile id is never uploaded.
- The sync store remembers `ownerId` (the auth user id it synced for). If a different adult signs in, `remoteIds`, `pushed`, `classId` and the outbox are reset so the readers are uploaded fresh into the new adult's class.

### 4.3 Push cycle (`pushNow`)
Debounced 3 s after any profile/settings change; also runs at sign-in, at app start with a session, and from "Sync now". On failure the status becomes `error` and it retries with backoff (30 s doubling to 5 min).

1. Ensure the default class: select the oldest class of the user, else insert `{ code: 'CLASS1' }`. Cache `classId`.
2. Deletes: every `remoteIds` entry whose local profile is gone -> `delete from students where id in (...)`, then drop the entries.
3. Dirty check: `profileHash(profile)` vs `pushed[localId]`. Only dirty profiles are sent.
4. For dirty profiles, in one request per table: upsert `students`, upsert `lesson_progress`, upsert `skill_mastery`, upsert `heart_word_reads`, upsert `play_days` (ignore duplicates). Then per dirty student delete `lesson_progress` rows whose lesson is no longer present locally (a teacher can move a reader backwards).
5. Events: send up to 200 queued events (`upsert` with `ignoreDuplicates` on `id`), then drop them from the outbox. Events for deleted profiles are dropped.
6. Record the new hashes and `lastSyncedAt`.

### 4.4 Analytics events
Derived by diffing the profiles store (`diffEvents(prev, next)`), so no game code changes:
- `skills[k].attempts` went up -> `item` with `skill`, `first_try`.
- New entry in `stars[lesson]` -> `game_complete` with `lesson`, `game`.
- New key in `lessonDates` -> `lesson_complete` with `lesson`.
- `placementLesson` changed to a number -> `placement` with `lesson`.
- `currentLesson` changed with no new `lessonDates` key and no placement change -> `lesson_moved` with `lesson`.
The outbox is capped at 500 events (oldest dropped).

### 4.5 Settings
`soundOn`, `slowVoice`, `calmMode`, `playfulVoice` are upserted to `teacher_settings` when they change. At sign-in the cloud row, if any, is applied once to the device. `voiceId` never syncs.

## 5. Module layout and interfaces

| File | Owner task | Purpose |
|---|---|---|
| `supabase/migrations/*.sql`, `supabase/tests/rls.sql` | DB | Schema, RLS, proof script. |
| `src/lib/supabase.ts` | Sync | Client (`supabase`, `isSupabaseConfigured`, `checkSupabaseConnection`). Auth storage is AsyncStorage. |
| `src/lib/sync/mapping.ts` | Sync | **Pure** functions and row types. No Supabase, React or store imports (types only from the store), so jest can test it. |
| `src/store/sync.ts` | Sync | Persisted Zustand sync state. |
| `src/lib/sync/engine.ts` | Sync | Auth, push cycle, cloud roster, restore. The only file that calls Supabase tables. |
| `app/_layout.tsx` | Sync | Calls `startSync()` once. |
| `tests/sync-mapping.test.ts`, `tests/sync-engine.test.ts` | Sync | Jest tests. |
| `src/components/cloud.tsx` | UI | `CloudCard`, `CloudRoster`. |
| `app/grownups.tsx` | UI | Mounts the two components (small edits only). |

### `src/lib/sync/mapping.ts`
```ts
import type { GameKey, Profile, Skill } from "../../store/profiles";

export interface StudentRow { id: string; class_id: string; code: string; age_band: number | null; current_lesson: number; placement_lesson: number | null; xp: number; created_at: string }
export interface LessonProgressRow { student_id: string; lesson: number; completed: boolean; completed_on: string | null; star_hear_it: boolean; star_trace: boolean; star_bubbles: boolean }
export interface SkillMasteryRow { student_id: string; skill: Skill; attempts: number; first_try: number }
export interface HeartWordRow { student_id: string; word_id: string; reads: number }
export interface PlayDayRow { student_id: string; day: string }
export type EventKind = "item" | "game_complete" | "lesson_complete" | "lesson_moved" | "placement";
export interface AttemptEventRow { id: string; student_id: string; occurred_at: string; kind: EventKind; skill: Skill | null; game: GameKey | null; lesson: number | null; first_try: boolean | null }
export interface StudentRows { student: StudentRow; lessons: LessonProgressRow[]; skills: SkillMasteryRow[]; heartWords: HeartWordRow[]; days: PlayDayRow[] }

/** Outbox event: like AttemptEventRow but keyed by the local profile id and epoch ms. */
export interface QueuedEvent { id: string; localId: string; at: number; kind: EventKind; skill: Skill | null; game: GameKey | null; lesson: number | null; firstTry: boolean | null }

/** Shape returned by the nested roster select; validated with zod before use. */
export interface RemoteStudent extends StudentRow { updated_at: string; lesson_progress: Omit<LessonProgressRow, "student_id">[]; skill_mastery: Omit<SkillMasteryRow, "student_id">[]; heart_word_reads: Omit<HeartWordRow, "student_id">[]; play_days: { day: string }[] }

export function newUuid(): string;                                   // crypto.randomUUID with a v4 fallback
export function profileToRows(p: Profile, studentId: string, classId: string): StudentRows; // drops anything that fails the DB patterns (bad code -> "S000", bad word ids and days skipped, lessons outside 1..128 skipped)
export function profileHash(p: Profile): string;                     // stable string over synced fields only (nickname/activity changes do not dirty it)
export function diffEvents(prev: Profile[], next: Profile[], now: number, makeId?: () => string): QueuedEvent[];
export function eventToRow(e: QueuedEvent, studentId: string): AttemptEventRow;
export function parseRemoteStudents(data: unknown): RemoteStudent[]; // zod; invalid rows are dropped, never thrown
export function remoteToProfile(r: RemoteStudent, localId: string, nickname: string): Profile; // activity: []
export const SELECT_ROSTER: string;                                  // "id, class_id, code, ..., lesson_progress(...), skill_mastery(...), heart_word_reads(...), play_days(day)"
```

### `src/store/sync.ts`
```ts
export type SyncStatus = "off" | "signedOut" | "idle" | "syncing" | "error";
interface SyncState {
  // persisted
  ownerId: string | null; classId: string | null;
  remoteIds: Record<string, string>;   // local profile id -> students.id
  pushed: Record<string, string>;      // local profile id -> profileHash at last successful push
  outbox: QueuedEvent[]; lastSyncedAt: number | null; settingsHash: string | null;
  paused: boolean;                     // true after "Delete cloud data" until the next "Sync now" or sign-in
  // not persisted
  status: SyncStatus; email: string | null; error: string | null;
  patch: (p: Partial<SyncState>) => void;
  resetFor: (ownerId: string | null) => void;
}
export const useSync: UseBoundStore<StoreApi<SyncState>>;  // persist key "litlabs-sync", partialize the persisted fields
```

### `src/lib/sync/engine.ts`
```ts
export function startSync(): void;                       // idempotent; no-op when Supabase is not configured
export async function signIn(email: string, password: string): Promise<string | null>;   // null = ok, else a short friendly message
export async function signUp(email: string, password: string): Promise<{ error: string | null; needsConfirm: boolean }>;
export async function signOut(): Promise<void>;          // local data stays on the device
export async function pushNow(opts?: { resume?: boolean }): Promise<void>; // never throws; updates useSync status; resume clears `paused`
export async function fetchRoster(): Promise<RemoteStudent[]>;   // all students the signed-in adult owns; throws on network error
export function restoreStudent(r: RemoteStudent): string;        // adds a local profile (new generated nickname), links remoteIds, returns the local id
export async function deleteCloudData(): Promise<string | null>; // deletes every class of the signed-in adult (cascades); local data untouched
```
`pushNow` takes its dependencies from a small injectable object (`createEngine({ client, getProfiles, sync, ... })` or similar) so the jest test can drive it with a fake client.

### `src/components/cloud.tsx`
- `CloudCard`: Settings tab. Not configured -> one line saying cloud backup is off. Signed out -> email + password, "Sign in" and "Create account". Signed in -> email, status line, last synced time, "Sync now", "Sign out", "Delete cloud data" (two taps).
- `CloudRoster({ onOpen })`: Classroom tab, only when signed in. Lists every cloud student (ID, zoo friend, lesson, finished, days, last played, first try) with a "This device" tag or an "Add to this device" button, plus refresh and CSV export. Uses `fetchRoster` and `remoteToProfile` so the numbers are computed the same way as local ones.
- Copy rules: no em-dashes; avoid "wrong", "no", "bad", "fail", "incorrect"; never show XP or numeric levels to kids (these screens are behind the grown-up gate).

## 6. Applying the migration

The publishable key cannot run DDL, so a project owner has to apply it once.

**Dashboard (simplest):**
1. Open https://supabase.com/dashboard/project/jnrscvccldofaxfgkmdy/sql/new
2. Paste the whole of `supabase/migrations/20261111000000_init.sql` and press Run.
3. Check Table Editor: eight tables, each showing "RLS enabled".

**CLI:**
```sh
npx supabase login
npx supabase link --project-ref jnrscvccldofaxfgkmdy   # asks for the database password
npx supabase db push
```

**Auth settings** (Dashboard > Authentication):
- Providers > Email: enabled. With "Confirm email" on, a new adult must click the emailed link before signing in.
- URL Configuration: set Site URL to the deployed web URL (the GitHub Pages subpath) and add `http://localhost:8081` as a redirect URL for local runs.
- Google OAuth is not wired yet (needs a Google Cloud OAuth client; amendment F).

**App config:** `.env.local` (gitignored) holds `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (the publishable key). Never commit it and never put a service-role key in the app.

## 7. Testing the SQL locally

Needs any local Postgres 15+ (`brew install postgresql@16`). The script creates the `auth` stubs and roles Supabase normally provides, applies the migration and runs the RLS checks:
```sh
sh supabase/tests/run-local.sh
```
It uses a temporary cluster on port 54329 (override with `LITLABS_PG_PORT`) and removes it afterwards.

## 8. Unpausing a free project

Free Supabase projects pause after 7 days without activity. Symptoms: sign-in and sync show "Could not reach the cloud" and the project URL stops resolving. The app keeps working offline and nothing local is lost.

1. Open https://supabase.com/dashboard/project/jnrscvccldofaxfgkmdy
2. Press **Restore project** (or **Resume**) and wait a few minutes.
3. Open the app, go to Grown-ups > Settings and press "Sync now". Everything queued on the device uploads.

A project paused for more than 90 days cannot be restored from the dashboard; create a new one, apply the migration and update `.env.local`. To avoid pauses, open the app signed in at least once a week or upgrade the project.
