-- RLS proof for the Lit Labs schema. Run by run-local.sh against a throwaway DB.
-- Every check RAISEs on failure; psql runs with ON_ERROR_STOP.
\set ON_ERROR_STOP 1

-- Test helpers (security invoker, so they run with the caller's role).
create schema t;
grant usage on schema t to anon, authenticated;

-- Runs sql and returns the number of rows affected.
create function t.affected(sql text) returns bigint language plpgsql as $$
declare n bigint;
begin execute sql; get diagnostics n = row_count; return n; end $$;

-- Asserts that sql raises an error (any SQLSTATE, or the given one).
create function t.must_fail(label text, sql text, state text default null) returns void language plpgsql as $$
begin
  begin execute sql;
  exception when others then
    if state is not null and sqlstate <> state then
      raise exception '% : expected sqlstate %, got % (%)', label, state, sqlstate, sqlerrm;
    end if;
    return;
  end;
  raise exception '% : statement unexpectedly succeeded: %', label, sql;
end $$;

-- Asserts sql either errors or affects/returns zero rows.
create function t.nothing(label text, sql text) returns void language plpgsql as $$
declare n bigint;
begin
  begin execute sql; get diagnostics n = row_count;
  exception when others then return;
  end;
  if n <> 0 then raise exception '% : expected 0 rows, got %', label, n; end if;
end $$;

create function t.eq(label text, got bigint, want bigint) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '% : got %, want %', label, got, want; end if; end $$;

grant execute on all functions in schema t to anon, authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

-- ---------------------------------------------------------------------------
\echo '1. Teacher A creates and reads everything'
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.classes (id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'CLASS1');
do $$ begin
  perform t.eq('A class teacher_id default',
    (select count(*) from public.classes where teacher_id = '00000000-0000-0000-0000-00000000000a'), 1);
end $$;
insert into public.students (id, class_id, code, age_band, current_lesson)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'S001', 5, 3),
         ('aaaaaaaa-0000-0000-0000-0000000000a2', 'aaaaaaaa-0000-0000-0000-000000000001', 'S002', null, 1);
insert into public.lesson_progress (student_id, lesson, completed, completed_on, star_hear_it)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', 1, true, '2026-11-01', true),
         ('aaaaaaaa-0000-0000-0000-0000000000a1', 2, true, null, false);
insert into public.skill_mastery (student_id, skill, attempts, first_try)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'blending', 10, 7);
insert into public.heart_word_reads (student_id, word_id, reads)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'HW-001', 4);
insert into public.play_days (student_id, day)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', '2026-11-01'), ('aaaaaaaa-0000-0000-0000-0000000000a1', '2026-11-02');
insert into public.attempt_events (id, student_id, occurred_at, kind, skill, first_try)
  values ('aaaaaaaa-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'item', 'blending', true);
insert into public.teacher_settings (sound_on) values (false);
-- PostgREST-style upserts by the owner.
insert into public.lesson_progress (student_id, lesson, completed)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', 1, true)
  on conflict (student_id, lesson) do update set star_trace = true;
insert into public.students (id, class_id, code, current_lesson)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'S001', 4)
  on conflict (id) do update set current_lesson = excluded.current_lesson;
insert into public.teacher_settings (teacher_id, calm_mode)
  values ('00000000-0000-0000-0000-00000000000a', true)
  on conflict (teacher_id) do update set calm_mode = excluded.calm_mode;
insert into public.attempt_events (id, student_id, occurred_at, kind)
  values ('aaaaaaaa-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'item')
  on conflict (id) do nothing;
do $$ begin
  perform t.eq('A classes', (select count(*) from public.classes), 1);
  perform t.eq('A students', (select count(*) from public.students), 2);
  perform t.eq('A lesson_progress', (select count(*) from public.lesson_progress), 2);
  perform t.eq('A upsert star_trace', (select count(*) from public.lesson_progress where lesson = 1 and star_trace), 1);
  perform t.eq('A upsert current_lesson', (select current_lesson from public.students where code = 'S001'), 4);
  perform t.eq('A skill_mastery', (select count(*) from public.skill_mastery), 1);
  perform t.eq('A heart_word_reads', (select count(*) from public.heart_word_reads), 1);
  perform t.eq('A play_days', (select count(*) from public.play_days), 2);
  perform t.eq('A attempt_events', (select count(*) from public.attempt_events), 1);
  perform t.eq('A teacher_settings', (select count(*) from public.teacher_settings where calm_mode and not sound_on), 1);
  perform t.eq('A view rows', (select count(*) from public.student_summary), 2);
  perform t.eq('A view lessons_finished', (select lessons_finished from public.student_summary where code = 'S001'), 2);
  perform t.eq('A view days_played', (select days_played from public.student_summary where code = 'S001'), 2);
  perform t.eq('A view first_try', (select first_try from public.student_summary where code = 'S001'), 7);
  -- attempt_events is append-only.
  perform t.must_fail('A update attempt_events',
    $q$update public.attempt_events set first_try = false$q$, '42501');
  -- TRUNCATE bypasses RLS and must not be granted.
  perform t.must_fail('A truncate students', $q$truncate public.students cascade$q$, '42501');
end $$;
commit;

-- ---------------------------------------------------------------------------
\echo '2. Teacher B is isolated from A'
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.classes (id) values ('bbbbbbbb-0000-0000-0000-000000000001');
insert into public.students (id, class_id, code)
  values ('bbbbbbbb-0000-0000-0000-0000000000b1', 'bbbbbbbb-0000-0000-0000-000000000001', 'S001');
do $$
declare tbl text;
begin
  foreach tbl in array array['classes','students','lesson_progress','skill_mastery','heart_word_reads',
                             'play_days','attempt_events','teacher_settings','student_summary'] loop
    perform t.eq('B count ' || tbl,
      t.affected(format('select 1 from public.%I where %s', tbl,
        case tbl when 'classes' then $c$teacher_id = '00000000-0000-0000-0000-00000000000a'$c$
                 when 'teacher_settings' then $c$teacher_id = '00000000-0000-0000-0000-00000000000a'$c$
                 when 'student_summary' then $c$class_id = 'aaaaaaaa-0000-0000-0000-000000000001'$c$
                 when 'students' then $c$class_id = 'aaaaaaaa-0000-0000-0000-000000000001'$c$
                 else $c$student_id::text like 'aaaaaaaa%'$c$ end)), 0);
  end loop;
  perform t.eq('B sees only own classes', (select count(*) from public.classes), 1);
  perform t.eq('B view sees only own', (select count(*) from public.student_summary), 1);

  -- Updates and deletes on A's rows affect nothing.
  perform t.eq('B update A class', t.affected($q$update public.classes set code = 'CLASS9' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$), 0);
  perform t.eq('B delete A class', t.affected($q$delete from public.classes where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$), 0);
  perform t.eq('B update A student', t.affected($q$update public.students set xp = 99 where class_id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$), 0);
  perform t.eq('B delete A students', t.affected($q$delete from public.students where class_id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$), 0);
  foreach tbl in array array['lesson_progress','skill_mastery','heart_word_reads','play_days','attempt_events'] loop
    perform t.eq('B delete A ' || tbl, t.affected(format(
      $q$delete from public.%I where student_id = 'aaaaaaaa-0000-0000-0000-0000000000a1'$q$, tbl)), 0);
  end loop;
  foreach tbl in array array['lesson_progress','skill_mastery','heart_word_reads'] loop
    perform t.eq('B update A ' || tbl, t.affected(format(
      $q$update public.%I set updated_at = now() where student_id = 'aaaaaaaa-0000-0000-0000-0000000000a1'$q$, tbl)), 0);
  end loop;
  perform t.eq('B update A settings', t.affected($q$update public.teacher_settings set sound_on = true where teacher_id = '00000000-0000-0000-0000-00000000000a'$q$), 0);
  perform t.eq('B delete A settings', t.affected($q$delete from public.teacher_settings where teacher_id = '00000000-0000-0000-0000-00000000000a'$q$), 0);

  -- Inserts into A's space are rejected.
  perform t.must_fail('B student into A class', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'S009')$q$, '42501');
  perform t.must_fail('B lesson for A student', $q$insert into public.lesson_progress (student_id, lesson) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 9)$q$, '42501');
  perform t.must_fail('B skill for A student', $q$insert into public.skill_mastery (student_id, skill) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'spelling')$q$, '42501');
  perform t.must_fail('B heart word for A student', $q$insert into public.heart_word_reads (student_id, word_id) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'HW-9')$q$, '42501');
  perform t.must_fail('B play day for A student', $q$insert into public.play_days (student_id, day) values ('aaaaaaaa-0000-0000-0000-0000000000a1', '2026-01-01')$q$, '42501');
  perform t.must_fail('B event for A student', $q$insert into public.attempt_events (student_id, occurred_at, kind) values ('aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'item')$q$, '42501');
  perform t.must_fail('B move own student to A class', $q$update public.students set class_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = 'bbbbbbbb-0000-0000-0000-0000000000b1'$q$, '42501');
  perform t.must_fail('B set class teacher_id to A', $q$update public.classes set teacher_id = '00000000-0000-0000-0000-00000000000a' where id = 'bbbbbbbb-0000-0000-0000-000000000001'$q$, '42501');
  perform t.must_fail('B insert class for A', $q$insert into public.classes (teacher_id, code) values ('00000000-0000-0000-0000-00000000000a', 'CLASS7')$q$, '42501');
  perform t.must_fail('B insert settings for A', $q$insert into public.teacher_settings (teacher_id) values ('00000000-0000-0000-0000-00000000000a')$q$, '42501');
  -- Upsert hijack of A's student id.
  perform t.must_fail('B upsert A student id', $q$insert into public.students (id, class_id, code) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'bbbbbbbb-0000-0000-0000-000000000001', 'S001') on conflict (id) do update set class_id = excluded.class_id$q$, '42501');
  perform t.must_fail('B upsert A settings', $q$insert into public.teacher_settings (teacher_id) values ('00000000-0000-0000-0000-00000000000a') on conflict (teacher_id) do update set sound_on = true$q$, '42501');
  -- Helpers say false for A's ids.
  if public.owns_class('aaaaaaaa-0000-0000-0000-000000000001') or public.owns_student('aaaaaaaa-0000-0000-0000-0000000000a1') then
    raise exception 'B owns_* returned true for A ids';
  end if;
  perform t.must_fail('B update attempt_events', $q$update public.attempt_events set kind = 'item'$q$, '42501');
end $$;
commit;

\echo '2b. A data unchanged after B attempts'
do $$ begin
  perform t.eq('A students intact', (select count(*) from public.students where class_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 2);
  perform t.eq('A class code intact', (select count(*) from public.classes where code = 'CLASS1' and teacher_id = '00000000-0000-0000-0000-00000000000a'), 1);
  perform t.eq('A xp intact', (select max(xp) from public.students where class_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0);
  perform t.eq('A events intact', (select count(*) from public.attempt_events), 1);
end $$;

-- ---------------------------------------------------------------------------
\echo '3. anon reaches nothing'
begin;
set local role anon;
do $$
declare tbl text;
begin
  foreach tbl in array array['classes','students','lesson_progress','skill_mastery','heart_word_reads',
                             'play_days','attempt_events','teacher_settings','student_summary'] loop
    perform t.must_fail('anon select ' || tbl, format('select * from public.%I', tbl), '42501');
    perform t.nothing('anon delete ' || tbl, format('delete from public.%I', tbl));
    perform t.nothing('anon update ' || tbl, format('update public.%I set updated_at = now()', tbl));
    perform t.must_fail('anon truncate ' || tbl, format('truncate public.%I cascade', tbl));
  end loop;
  perform t.must_fail('anon insert class', $q$insert into public.classes (teacher_id) values ('00000000-0000-0000-0000-00000000000a')$q$, '42501');
  perform t.must_fail('anon insert student', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'S5')$q$, '42501');
  perform t.must_fail('anon insert event', $q$insert into public.attempt_events (student_id, occurred_at, kind) values ('aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'item')$q$, '42501');
  perform t.must_fail('anon owns_class', $q$select public.owns_class('aaaaaaaa-0000-0000-0000-000000000001')$q$, '42501');
  perform t.must_fail('anon owns_student', $q$select public.owns_student('aaaaaaaa-0000-0000-0000-0000000000a1')$q$, '42501');
  perform t.must_fail('anon touch_updated_at', $q$select public.touch_updated_at()$q$);
end $$;
commit;

-- ---------------------------------------------------------------------------
\echo '4. CHECK constraints'
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  perform t.must_fail('student code with name', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Sam Smith')$q$, '23514');
  perform t.must_fail('student code lowercase', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 's001')$q$, '23514');
  perform t.must_fail('student code too long', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'S00000001')$q$, '23514');
  perform t.must_fail('student code EMMA', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'EMMA')$q$, '23514');
  perform t.must_fail('student code SAMUEL', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'SAMUEL')$q$, '23514');
  perform t.must_fail('student code empty', $q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', '')$q$, '23514');
  perform t.eq('student code JD ok', t.affected($q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'JD')$q$), 1);
  perform t.eq('student code S001 ok', t.affected($q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', 'S001')$q$), 1);
  perform t.eq('student code 12 ok', t.affected($q$insert into public.students (class_id, code) values ('aaaaaaaa-0000-0000-0000-000000000001', '12')$q$), 1);
  perform t.must_fail('class code ROOM12', $q$insert into public.classes (code) values ('ROOM12')$q$, '23514');
  perform t.eq('class code CLASS2 ok', t.affected($q$insert into public.classes (code) values ('CLASS2')$q$), 1);
  perform t.must_fail('class code spaces', $q$insert into public.classes (code) values ('ROOM 12')$q$, '23514');
  perform t.must_fail('lesson 0', $q$insert into public.lesson_progress (student_id, lesson) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 0)$q$, '23514');
  perform t.must_fail('lesson 129', $q$insert into public.lesson_progress (student_id, lesson) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 129)$q$, '23514');
  perform t.must_fail('current_lesson 129', $q$update public.students set current_lesson = 129$q$, '23514');
  perform t.must_fail('unknown skill', $q$insert into public.skill_mastery (student_id, skill) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'math')$q$, '23514');
  perform t.must_fail('event unknown kind', $q$insert into public.attempt_events (student_id, occurred_at, kind) values ('aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'note')$q$, '23514');
  perform t.must_fail('event unknown game', $q$insert into public.attempt_events (student_id, occurred_at, kind, game) values ('aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'game_complete', 'chess')$q$, '23514');
  perform t.must_fail('event unknown skill', $q$insert into public.attempt_events (student_id, occurred_at, kind, skill) values ('aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'item', 'math')$q$, '23514');
  perform t.must_fail('word_id the', $q$insert into public.heart_word_reads (student_id, word_id) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'the')$q$, '23514');
  perform t.must_fail('first_try > attempts', $q$insert into public.skill_mastery (student_id, skill, attempts, first_try) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'spelling', 2, 3)$q$, '23514');
  perform t.must_fail('age_band 9', $q$insert into public.students (class_id, code, age_band) values ('aaaaaaaa-0000-0000-0000-000000000001', 'S010', 9)$q$, '23514');
  perform t.must_fail('negative xp', $q$update public.students set xp = -1$q$, '23514');
end $$;
commit;

-- ---------------------------------------------------------------------------
\echo '5. Cascades'
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
delete from public.classes where id = 'aaaaaaaa-0000-0000-0000-000000000001';
commit;
do $$
declare tbl text;
begin
  perform t.eq('cascade students', (select count(*) from public.students where class_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0);
  foreach tbl in array array['lesson_progress','skill_mastery','heart_word_reads','play_days','attempt_events'] loop
    perform t.eq('cascade ' || tbl, t.affected(format($q$select 1 from public.%I where student_id::text like 'aaaaaaaa%%'$q$, tbl)), 0);
  end loop;
  perform t.eq('A settings survive class delete', (select count(*) from public.teacher_settings where teacher_id = '00000000-0000-0000-0000-00000000000a'), 1);
  perform t.eq('B untouched', (select count(*) from public.students where class_id = 'bbbbbbbb-0000-0000-0000-000000000001'), 1);
end $$;

-- Account deletion (as the database owner, like Supabase Auth would).
insert into public.teacher_settings (teacher_id) values ('00000000-0000-0000-0000-00000000000b');
insert into public.play_days (student_id, day) values ('bbbbbbbb-0000-0000-0000-0000000000b1', '2026-11-03');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  perform t.eq('user cascade classes', (select count(*) from public.classes where teacher_id = '00000000-0000-0000-0000-00000000000b'), 0);
  perform t.eq('user cascade students', (select count(*) from public.students where id = 'bbbbbbbb-0000-0000-0000-0000000000b1'), 0);
  perform t.eq('user cascade play_days', (select count(*) from public.play_days where student_id = 'bbbbbbbb-0000-0000-0000-0000000000b1'), 0);
  perform t.eq('user cascade settings', (select count(*) from public.teacher_settings where teacher_id = '00000000-0000-0000-0000-00000000000b'), 0);
end $$;

\echo 'rls.sql: all checks passed'
