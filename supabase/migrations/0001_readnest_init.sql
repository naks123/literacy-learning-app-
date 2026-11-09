-- ReadNest schema. Run in the Supabase SQL editor (or `supabase db push`).
-- Privacy: students are identified only by a teacher-chosen anonymous code and a generated
-- nickname. No names, birthdays, photos, audio, emails or free text are stored for students.
-- Every row belongs to a class, and every class belongs to one teacher (auth.users).

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id text primary key,                         -- device-generated id
  class_id uuid not null references public.classes(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{1,8}$'),  -- anonymous ID (number or initials)
  nickname text not null check (char_length(nickname) <= 40), -- generated, e.g. "Sunny Otter 27"
  current_lesson int not null default 1 check (current_lesson between 1 and 128),
  placement_lesson int check (placement_lesson between 1 and 128),
  completed int[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, code)
);

create table if not exists public.sessions (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  lesson int not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  completed boolean not null default false
);

create table if not exists public.attempts (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  session_id text not null references public.sessions(id) on delete cascade,
  at timestamptz not null,
  activity text not null check (activity in ('letterSounds','tracing','pictureMatch','wordBuilder','sentenceBuilder','heartWord','diagnostic')),
  lesson int not null,
  target text not null check (char_length(target) <= 200), -- curriculum grapheme/word/sentence only
  target_kind text not null check (target_kind in ('grapheme','word','sentence')),
  correct boolean not null,
  attempt int not null check (attempt >= 1),
  response_ms int not null check (response_ms >= 0)
);

create table if not exists public.level_changes (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  at timestamptz not null,
  from_lesson int not null,
  to_lesson int not null,
  by text not null check (by in ('teacher','diagnostic')),
  changed_by uuid default auth.uid() references auth.users(id), -- which teacher account
  note text check (char_length(note) <= 200)
);

create index if not exists attempts_student_at on public.attempts (student_id, at);
create index if not exists sessions_student_started on public.sessions (student_id, started_at);
create index if not exists students_class on public.students (class_id);

-- ---------- row level security: a teacher only ever sees their own classes ----------
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.sessions enable row level security;
alter table public.attempts enable row level security;
alter table public.level_changes enable row level security;

create or replace function public.owns_student(sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students s join classes c on c.id = s.class_id where s.id = sid and c.teacher_id = auth.uid());
$$;

drop policy if exists "own classes" on public.classes;
create policy "own classes" on public.classes for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

drop policy if exists "own students" on public.students;
create policy "own students" on public.students for all
  using (exists (select 1 from classes c where c.id = class_id and c.teacher_id = auth.uid()))
  with check (exists (select 1 from classes c where c.id = class_id and c.teacher_id = auth.uid()));

drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions for all using (owns_student(student_id)) with check (owns_student(student_id));

drop policy if exists "own attempts" on public.attempts;
create policy "own attempts" on public.attempts for all using (owns_student(student_id)) with check (owns_student(student_id));

drop policy if exists "own level changes" on public.level_changes;
create policy "own level changes" on public.level_changes for all using (owns_student(student_id)) with check (owns_student(student_id));
