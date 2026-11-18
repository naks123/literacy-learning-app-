-- Lit Labs: initial schema.
--
-- Privacy rules (see CLAUDE.md): no child names, birthdates, photos, audio or
-- free text in any synced table. Every text column below is either an enum-like
-- value or is locked to a strict pattern by a CHECK constraint. Children are
-- identified only by a teacher-assigned anonymous code such as S001.
--
-- Ownership: auth.users (teacher or other adult) -> classes -> students -> progress.
-- Row level security limits every row to the adult who owns the class.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Short label CLASS1 to CLASS999. Not free text.
  code        text not null default 'CLASS1' check (code ~ '^CLASS[0-9]{1,3}$'),
  created_at  timestamptz not null default now(),
  unique (teacher_id, code)
);

create table public.students (
  id                uuid primary key default gen_random_uuid(),
  class_id          uuid not null references public.classes (id) on delete cascade,
  -- Teacher-assigned anonymous ID: at most 2 letters then digits (S001, JD, 12).
  -- Never a name: 'EMMA' or 'SAMUEL' cannot be stored.
  code              text not null check (code ~ '^[A-Z]{0,2}[0-9]{0,6}$' and length(code) between 1 and 8),
  -- Optional coarse age band. Never a birthdate.
  age_band          smallint check (age_band between 4 and 7),
  current_lesson    smallint not null default 1 check (current_lesson between 1 and 128),
  placement_lesson  smallint check (placement_lesson between 1 and 128),
  -- Grown-up facing only. Kids never see XP.
  xp                integer not null default 0 check (xp >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index students_class_id_idx on public.students (class_id);

create table public.lesson_progress (
  student_id    uuid not null references public.students (id) on delete cascade,
  lesson        smallint not null check (lesson between 1 and 128),
  completed     boolean not null default false,
  -- Date the lesson was first finished on the device. Null when a teacher skipped the child past it.
  completed_on  date,
  star_hear_it  boolean not null default false,
  star_trace    boolean not null default false,
  star_bubbles  boolean not null default false,
  updated_at    timestamptz not null default now(),
  primary key (student_id, lesson)
);

create table public.skill_mastery (
  student_id  uuid not null references public.students (id) on delete cascade,
  skill       text not null check (skill in ('letterSounds', 'blending', 'handwriting', 'spelling', 'sentences', 'heartWords')),
  attempts    integer not null default 0 check (attempts >= 0),
  first_try   integer not null default 0 check (first_try >= 0),
  updated_at  timestamptz not null default now(),
  primary key (student_id, skill),
  check (first_try <= attempts)
);

create table public.heart_word_reads (
  student_id  uuid not null references public.students (id) on delete cascade,
  -- Curriculum ID such as HW-001. Not the word a child typed or said.
  word_id     text not null check (word_id ~ '^HW-[0-9]{1,4}$'),
  reads       integer not null default 0 check (reads >= 0),
  updated_at  timestamptz not null default now(),
  primary key (student_id, word_id)
);

create table public.play_days (
  student_id  uuid not null references public.students (id) on delete cascade,
  day         date not null,
  primary key (student_id, day)
);

-- Append-only analytics. Structured fields only: no answers, text or audio.
create table public.attempt_events (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students (id) on delete cascade,
  occurred_at  timestamptz not null,
  kind         text not null check (kind in ('item', 'game_complete', 'lesson_complete', 'lesson_moved', 'placement')),
  skill        text check (skill in ('letterSounds', 'blending', 'handwriting', 'spelling', 'sentences', 'heartWords')),
  game         text check (game in ('hearIt', 'trace', 'bubbles')),
  lesson       smallint check (lesson between 1 and 128),
  first_try    boolean,
  created_at   timestamptz not null default now()
);
create index attempt_events_student_time_idx on public.attempt_events (student_id, occurred_at desc);

-- Accessibility and voice preferences that follow the adult between devices.
create table public.teacher_settings (
  teacher_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  sound_on       boolean not null default true,
  slow_voice     boolean not null default false,
  calm_mode      boolean not null default false,
  playful_voice  boolean not null default true,
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger students_touch before update on public.students
  for each row execute function public.touch_updated_at();
create trigger lesson_progress_touch before update on public.lesson_progress
  for each row execute function public.touch_updated_at();
create trigger skill_mastery_touch before update on public.skill_mastery
  for each row execute function public.touch_updated_at();
create trigger heart_word_reads_touch before update on public.heart_word_reads
  for each row execute function public.touch_updated_at();
create trigger teacher_settings_touch before update on public.teacher_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Ownership helpers. SECURITY DEFINER so policies on child tables can check
-- ownership without re-entering RLS on the parent tables.
-- ---------------------------------------------------------------------------

create function public.owns_class(target uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classes c
    where c.id = target and c.teacher_id = (select auth.uid())
  );
$$;

create function public.owns_student(target uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.students s
    join public.classes c on c.id = s.class_id
    where s.id = target and c.teacher_id = (select auth.uid())
  );
$$;

-- Supabase's default privileges grant EXECUTE on new functions to anon,
-- authenticated and service_role, so revoke explicitly from everyone first.
revoke all on function public.owns_class(uuid) from public, anon, authenticated;
revoke all on function public.owns_student(uuid) from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.owns_class(uuid) to authenticated;
grant execute on function public.owns_student(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security. Signed-in adults only; nothing is readable with the
-- publishable (anon) key alone.
-- ---------------------------------------------------------------------------

alter table public.classes          enable row level security;
alter table public.students         enable row level security;
alter table public.lesson_progress  enable row level security;
alter table public.skill_mastery    enable row level security;
alter table public.heart_word_reads enable row level security;
alter table public.play_days        enable row level security;
alter table public.attempt_events   enable row level security;
alter table public.teacher_settings enable row level security;

-- Supabase's default privileges grant ALL (including TRUNCATE, which bypasses
-- RLS, and UPDATE on attempt_events) to anon and authenticated on every new
-- table. Strip everything, then grant back only what the app needs.
revoke all on public.classes, public.students, public.lesson_progress, public.skill_mastery,
  public.heart_word_reads, public.play_days, public.attempt_events, public.teacher_settings
  from anon, authenticated, public;

grant select, insert, update, delete on public.classes, public.students, public.lesson_progress,
  public.skill_mastery, public.heart_word_reads, public.play_days, public.teacher_settings
  to authenticated;
-- Events are append-only: no update.
grant select, insert, delete on public.attempt_events to authenticated;

create policy classes_owner on public.classes
  for all to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy students_owner on public.students
  for all to authenticated
  using (public.owns_class(class_id))
  with check (public.owns_class(class_id));

create policy lesson_progress_owner on public.lesson_progress
  for all to authenticated
  using (public.owns_student(student_id))
  with check (public.owns_student(student_id));

create policy skill_mastery_owner on public.skill_mastery
  for all to authenticated
  using (public.owns_student(student_id))
  with check (public.owns_student(student_id));

create policy heart_word_reads_owner on public.heart_word_reads
  for all to authenticated
  using (public.owns_student(student_id))
  with check (public.owns_student(student_id));

create policy play_days_owner on public.play_days
  for all to authenticated
  using (public.owns_student(student_id))
  with check (public.owns_student(student_id));

create policy attempt_events_select on public.attempt_events
  for select to authenticated
  using (public.owns_student(student_id));
create policy attempt_events_insert on public.attempt_events
  for insert to authenticated
  with check (public.owns_student(student_id));
create policy attempt_events_delete on public.attempt_events
  for delete to authenticated
  using (public.owns_student(student_id));

create policy teacher_settings_owner on public.teacher_settings
  for all to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Teacher progress view. security_invoker makes the view obey the caller's RLS.
-- ---------------------------------------------------------------------------

create view public.student_summary
with (security_invoker = true)
as
select
  s.id as student_id,
  s.class_id,
  s.code,
  s.current_lesson,
  s.updated_at,
  (select count(*) from public.lesson_progress lp where lp.student_id = s.id and lp.completed) as lessons_finished,
  (select count(*) from public.play_days d where d.student_id = s.id) as days_played,
  (select max(d.day) from public.play_days d where d.student_id = s.id) as last_played,
  (select coalesce(sum(m.attempts), 0) from public.skill_mastery m where m.student_id = s.id) as attempts,
  (select coalesce(sum(m.first_try), 0) from public.skill_mastery m where m.student_id = s.id) as first_try
from public.students s;

revoke all on public.student_summary from anon, authenticated, public;
grant select on public.student_summary to authenticated;
