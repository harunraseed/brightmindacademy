-- =====================================================================
-- BrightMind Academy - update 3: roles + student portal
-- Run once in Supabase > SQL Editor, AFTER 0001 and 0002. Safe to re-run.
--
-- IMPORTANT: create your own (teacher/admin) login BEFORE running this file.
-- Every account that exists when this file first runs becomes an ADMIN.
-- Accounts created later get their role from the app's User Management page.
--
-- What it adds:
--   1. profiles        one row per login, with a role: admin | teacher | student
--   2. Role-based Row-Level Security on every table (replaces "any signed-in
--      user can do everything"). Students only ever see their own data.
--   3. Attendance on each class (present / absent / late / excused)
--   4. homework + homework_submissions (photo uploads, approve / redo / reject)
--   5. worksheets (shared with every student of the same grade + board)
--   6. tests + test_results (marks, charts, reports)
--   7. report_remarks (teacher remarks for weekly / monthly reports)
--   8. audit_log, rate_limits (security housekeeping)
--   9. Private storage buckets: materials (worksheets, homework files),
--      submissions (student homework photos)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  role                  text not null default 'student' check (role in ('admin', 'teacher', 'student')),
  full_name             text,
  email                 text,
  student_id            uuid unique references public.students (id) on delete set null,
  is_active             boolean not null default true,
  must_change_password  boolean not null default false,
  password_changed_at   timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint profiles_student_link check (role = 'student' or student_id is null)
);

create index if not exists profiles_role_idx on public.profiles (role);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Existing logins (your instructor account) become admins. Runs only for
-- accounts that have no profile yet, so re-running never changes roles.
insert into public.profiles (id, role, email, full_name)
select u.id, 'admin', u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Keep the role in the login token too (used only for fast page routing;
-- the database always checks the profiles table).
update auth.users u
   set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', p.role)
  from public.profiles p
 where p.id = u.id
   and (u.raw_app_meta_data ->> 'role') is distinct from p.role;

-- New logins get a profile automatically. Role comes from app_metadata,
-- which only the server (service role) can set. Anything else = student
-- with no linked record, which can see nothing.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(new.raw_app_meta_data ->> 'role', 'student');
begin
  if v_role not in ('admin', 'teacher', 'student') then
    v_role := 'student';
  end if;
  insert into public.profiles (id, role, email, full_name)
  values (new.id, v_role, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. Role helpers (SECURITY DEFINER so policies can read profiles
--    without recursion; each only ever looks at the caller's own row)
-- ---------------------------------------------------------------------
create or replace function public.auth_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.is_active
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select public.auth_role()) in ('admin', 'teacher'), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select public.auth_role()) = 'admin', false)
$$;

create or replace function public.my_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.student_id from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'student' and p.is_active
$$;

create or replace function public.my_student_grade()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.grade from public.students s where s.id = (select public.my_student_id())
$$;

create or replace function public.my_student_board()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.board from public.students s where s.id = (select public.my_student_id())
$$;

-- The student's own profile, WITHOUT fees or private teacher notes.
create or replace function public.my_student_profile()
returns table (
  id uuid, full_name text, grade text, board text, subjects text[], timezone text,
  gmeet_link text, status text, city_location text, student_email text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.full_name, s.grade, s.board, s.subjects, s.timezone,
         s.gmeet_link, s.status, s.city_location, s.student_email
  from public.students s
  where s.id = (select public.my_student_id())
$$;

-- Called after a user sets a new password (first login / reset).
create or replace function public.mark_password_changed()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
     set must_change_password = false, password_changed_at = now()
   where id = (select auth.uid())
$$;

-- ---------------------------------------------------------------------
-- 3. Attendance on each class
-- ---------------------------------------------------------------------
alter table public.class_sessions add column if not exists attendance           text;
alter table public.class_sessions add column if not exists attendance_note      text;
alter table public.class_sessions add column if not exists attendance_marked_at timestamptz;

alter table public.class_sessions drop constraint if exists class_sessions_attendance_check;
alter table public.class_sessions
  add constraint class_sessions_attendance_check
  check (attendance is null or attendance in ('present', 'absent', 'late', 'excused'));

create index if not exists class_sessions_student_attendance_idx
  on public.class_sessions (student_id, attendance, start_datetime);

-- ---------------------------------------------------------------------
-- 4. Homework + submissions
-- ---------------------------------------------------------------------
create table if not exists public.homework (
  id               uuid primary key default gen_random_uuid(),
  title            text not null check (char_length(btrim(title)) between 2 and 160),
  instructions     text check (instructions is null or char_length(instructions) <= 5000),
  subject          text not null check (char_length(btrim(subject)) between 1 and 60),
  grade            text not null check (grade in ('1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th')),
  board            text check (board is null or board in ('CBSE', 'ICSE', 'State')),
  -- null = everyone in the grade (and board); otherwise only these students
  student_ids      uuid[],
  due_at           timestamptz not null,
  max_score        numeric(6, 2) check (max_score is null or max_score > 0),
  attachment_path  text,
  attachment_name  text,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists homework_grade_board_due_idx on public.homework (grade, board, due_at desc);
create index if not exists homework_due_idx on public.homework (due_at desc);
create index if not exists homework_student_ids_idx on public.homework using gin (student_ids);

drop trigger if exists homework_set_updated_at on public.homework;
create trigger homework_set_updated_at
  before update on public.homework
  for each row execute function public.set_updated_at();

create table if not exists public.homework_submissions (
  id               uuid primary key default gen_random_uuid(),
  homework_id      uuid not null references public.homework (id) on delete cascade,
  student_id       uuid not null references public.students (id) on delete cascade,
  file_paths       text[] not null default '{}',
  note             text check (note is null or char_length(note) <= 2000),
  status           text not null default 'submitted'
                   check (status in ('submitted', 'approved', 'needs_revision', 'rejected')),
  score            numeric(6, 2) check (score is null or score >= 0),
  teacher_comment  text check (teacher_comment is null or char_length(teacher_comment) <= 2000),
  attempt          integer not null default 1,
  history          jsonb not null default '[]'::jsonb,
  submitted_at     timestamptz not null default now(),
  reviewed_at      timestamptz,
  reviewed_by      uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint homework_submissions_unique unique (homework_id, student_id)
);

create index if not exists homework_submissions_student_idx on public.homework_submissions (student_id, submitted_at desc);
create index if not exists homework_submissions_status_idx  on public.homework_submissions (status);

drop trigger if exists homework_submissions_set_updated_at on public.homework_submissions;
create trigger homework_submissions_set_updated_at
  before update on public.homework_submissions
  for each row execute function public.set_updated_at();

-- Is this homework meant for this student?
create or replace function public.homework_is_for_student(p_homework_id uuid, p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.homework h
    join public.students s on s.id = p_student_id
    where h.id = p_homework_id
      and (
        (h.student_ids is not null and s.id = any (h.student_ids))
        or (h.student_ids is null and h.grade = s.grade and (h.board is null or h.board = s.board))
      )
  )
$$;

-- Students submit through this function only, so they can never change
-- the status, score or teacher comment themselves. Returns the file paths
-- of the previous attempt (the app deletes the ones no longer used).
create or replace function public.submit_homework(p_homework_id uuid, p_files text[], p_note text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sid   uuid := public.my_student_id();
  v_prev  public.homework_submissions%rowtype;
  v_old   text[] := '{}';
  f       text;
begin
  if v_sid is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not public.homework_is_for_student(p_homework_id, v_sid) then
    raise exception 'This homework is not assigned to you' using errcode = '42501';
  end if;
  if p_files is null or coalesce(array_length(p_files, 1), 0) = 0 or array_length(p_files, 1) > 10 then
    raise exception 'Attach between 1 and 10 photos' using errcode = '23514';
  end if;
  foreach f in array p_files loop
    if f not like (v_sid::text || '/' || p_homework_id::text || '/%') or f like '%..%' then
      raise exception 'Invalid file' using errcode = '42501';
    end if;
  end loop;
  if p_note is not null and char_length(p_note) > 2000 then
    raise exception 'Note is too long' using errcode = '23514';
  end if;

  select * into v_prev from public.homework_submissions
   where homework_id = p_homework_id and student_id = v_sid
   for update;

  if found then
    if v_prev.status = 'approved' then
      raise exception 'This homework is already approved' using errcode = '23514';
    end if;
    v_old := v_prev.file_paths;
    update public.homework_submissions set
      file_paths      = p_files,
      note            = nullif(btrim(p_note), ''),
      status          = 'submitted',
      attempt         = v_prev.attempt + 1,
      history         = v_prev.history || jsonb_build_array(jsonb_build_object(
                          'attempt', v_prev.attempt,
                          'submitted_at', v_prev.submitted_at,
                          'status', v_prev.status,
                          'teacher_comment', v_prev.teacher_comment,
                          'score', v_prev.score,
                          'reviewed_at', v_prev.reviewed_at)),
      submitted_at    = now(),
      score           = null,
      teacher_comment = null,
      reviewed_at     = null,
      reviewed_by     = null
    where id = v_prev.id;
  else
    insert into public.homework_submissions (homework_id, student_id, file_paths, note, status)
    values (p_homework_id, v_sid, p_files, nullif(btrim(p_note), ''), 'submitted');
  end if;

  return v_old;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Worksheets
-- ---------------------------------------------------------------------
create table if not exists public.worksheets (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 2 and 160),
  description  text check (description is null or char_length(description) <= 2000),
  subject      text not null check (char_length(btrim(subject)) between 1 and 60),
  grade        text not null check (grade in ('1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th')),
  -- null = every board in this grade
  board        text check (board is null or board in ('CBSE', 'ICSE', 'State')),
  file_path    text not null,
  file_name    text not null,
  mime_type    text,
  size_bytes   bigint,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists worksheets_grade_board_idx on public.worksheets (grade, board, created_at desc);

drop trigger if exists worksheets_set_updated_at on public.worksheets;
create trigger worksheets_set_updated_at
  before update on public.worksheets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 6. Tests + results
-- ---------------------------------------------------------------------
create table if not exists public.tests (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 2 and 160),
  subject      text not null check (char_length(btrim(subject)) between 1 and 60),
  grade        text not null check (grade in ('1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th')),
  board        text check (board is null or board in ('CBSE', 'ICSE', 'State')),
  test_date    date not null,
  max_marks    numeric(6, 2) not null check (max_marks > 0),
  description  text check (description is null or char_length(description) <= 2000),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists tests_date_idx on public.tests (test_date desc);
create index if not exists tests_grade_idx on public.tests (grade, board);

drop trigger if exists tests_set_updated_at on public.tests;
create trigger tests_set_updated_at
  before update on public.tests
  for each row execute function public.set_updated_at();

create table if not exists public.test_results (
  id          uuid primary key default gen_random_uuid(),
  test_id     uuid not null references public.tests (id) on delete cascade,
  student_id  uuid not null references public.students (id) on delete cascade,
  marks       numeric(6, 2) check (marks is null or marks >= 0),
  is_absent   boolean not null default false,
  remarks     text check (remarks is null or char_length(remarks) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint test_results_unique unique (test_id, student_id),
  constraint test_results_absent_no_marks check (not is_absent or marks is null)
);

create index if not exists test_results_student_idx on public.test_results (student_id);

drop trigger if exists test_results_set_updated_at on public.test_results;
create trigger test_results_set_updated_at
  before update on public.test_results
  for each row execute function public.set_updated_at();

create or replace function public.check_test_marks()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_max numeric;
begin
  select max_marks into v_max from public.tests where id = new.test_id;
  if new.marks is not null and new.marks > v_max then
    raise exception 'Marks cannot be more than %', v_max using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists test_results_check_marks on public.test_results;
create trigger test_results_check_marks
  before insert or update on public.test_results
  for each row execute function public.check_test_marks();

-- ---------------------------------------------------------------------
-- 7. Report remarks (teacher's words on weekly / monthly reports)
-- ---------------------------------------------------------------------
create table if not exists public.report_remarks (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  period_type   text not null check (period_type in ('week', 'month')),
  period_start  date not null,
  summary       text check (summary is null or char_length(summary) <= 2000),
  strengths     text check (strengths is null or char_length(strengths) <= 1000),
  improvements  text check (improvements is null or char_length(improvements) <= 1000),
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint report_remarks_unique unique (student_id, period_type, period_start)
);

drop trigger if exists report_remarks_set_updated_at on public.report_remarks;
create trigger report_remarks_set_updated_at
  before update on public.report_remarks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 8. Audit log + rate limits (written by the server only)
-- ---------------------------------------------------------------------
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  actor_email text,
  action      text not null,
  target      text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

create table if not exists public.rate_limits (
  key           text primary key,
  window_start  timestamptz not null default now(),
  hits          integer not null default 0
);

-- true = allowed, false = too many attempts in the window
create or replace function public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;

  -- light housekeeping
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return v_hits <= p_max;
end;
$$;

-- =====================================================================
-- Row-Level Security
-- =====================================================================
alter table public.profiles             enable row level security;
alter table public.homework             enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.worksheets           enable row level security;
alter table public.tests                enable row level security;
alter table public.test_results         enable row level security;
alter table public.report_remarks       enable row level security;
alter table public.audit_log            enable row level security;
alter table public.rate_limits          enable row level security;

-- Remove the old "any signed-in user can do everything" policies.
do $$
declare
  t text;
begin
  foreach t in array array['students', 'schedules', 'class_sessions', 'fee_records'] loop
    execute format('drop policy if exists "Authenticated full access" on public.%I', t);
  end loop;
end;
$$;

-- students: staff only. Students read their own (safe) profile via my_student_profile().
drop policy if exists "Staff manage students" on public.students;
create policy "Staff manage students" on public.students
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- schedules + classes: staff manage, students read their own.
drop policy if exists "Staff manage schedules" on public.schedules;
create policy "Staff manage schedules" on public.schedules
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read own schedules" on public.schedules;
create policy "Students read own schedules" on public.schedules
  for select to authenticated
  using (student_id = (select public.my_student_id()));

drop policy if exists "Staff manage classes" on public.class_sessions;
create policy "Staff manage classes" on public.class_sessions
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read own classes" on public.class_sessions;
create policy "Students read own classes" on public.class_sessions
  for select to authenticated
  using (student_id = (select public.my_student_id()));

-- fees: admin only.
drop policy if exists "Admins manage fees" on public.fee_records;
create policy "Admins manage fees" on public.fee_records
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- profiles: you read your own; staff read all. Changes go through the
-- server (service role) after an admin check, never directly.
drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));

-- homework
drop policy if exists "Staff manage homework" on public.homework;
create policy "Staff manage homework" on public.homework
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read their homework" on public.homework;
create policy "Students read their homework" on public.homework
  for select to authenticated
  using (
    (select public.my_student_id()) is not null
    and (
      (student_ids is not null and (select public.my_student_id()) = any (student_ids))
      or (
        student_ids is null
        and grade = (select public.my_student_grade())
        and (board is null or board = (select public.my_student_board()))
      )
    )
  );

-- submissions: staff manage; students read their own (they write via submit_homework()).
drop policy if exists "Staff manage submissions" on public.homework_submissions;
create policy "Staff manage submissions" on public.homework_submissions
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read own submissions" on public.homework_submissions;
create policy "Students read own submissions" on public.homework_submissions
  for select to authenticated
  using (student_id = (select public.my_student_id()));

-- worksheets: same grade + board, minus any students the teacher excluded
alter table public.worksheets add column if not exists excluded_student_ids uuid[] not null default '{}';
drop policy if exists "Staff manage worksheets" on public.worksheets;
create policy "Staff manage worksheets" on public.worksheets
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read class worksheets" on public.worksheets;
create policy "Students read class worksheets" on public.worksheets
  for select to authenticated
  using (
    (select public.my_student_id()) is not null
    and grade = (select public.my_student_grade())
    and (board is null or board = (select public.my_student_board()))
    and not ((select public.my_student_id()) = any (excluded_student_ids))
  );

-- tests + results
drop policy if exists "Staff manage tests" on public.tests;
create policy "Staff manage tests" on public.tests
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read own tests" on public.tests;
create policy "Students read own tests" on public.tests
  for select to authenticated
  using (exists (
    select 1 from public.test_results r
    where r.test_id = tests.id and r.student_id = (select public.my_student_id())
  ));

drop policy if exists "Staff manage results" on public.test_results;
create policy "Staff manage results" on public.test_results
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read own results" on public.test_results;
create policy "Students read own results" on public.test_results
  for select to authenticated
  using (student_id = (select public.my_student_id()));

-- report remarks
drop policy if exists "Staff manage remarks" on public.report_remarks;
create policy "Staff manage remarks" on public.report_remarks
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists "Students read own remarks" on public.report_remarks;
create policy "Students read own remarks" on public.report_remarks
  for select to authenticated
  using (student_id = (select public.my_student_id()));

-- audit log: admins read. rate_limits: no policies (server only).
drop policy if exists "Admins read audit log" on public.audit_log;
create policy "Admins read audit log" on public.audit_log
  for select to authenticated
  using ((select public.is_admin()));

-- Privileges -----------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'homework', 'homework_submissions', 'worksheets', 'tests',
                           'test_results', 'report_remarks', 'audit_log', 'rate_limits'] loop
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;

grant select on public.profiles to authenticated;
revoke insert, update, delete on public.profiles from authenticated;
grant select, insert, update, delete on public.homework, public.homework_submissions, public.worksheets,
  public.tests, public.test_results, public.report_remarks to authenticated;
grant select on public.audit_log to authenticated;
revoke all on public.rate_limits from authenticated;

revoke all on function public.auth_role()                               from public, anon;
revoke all on function public.is_staff()                                from public, anon;
revoke all on function public.is_admin()                                from public, anon;
revoke all on function public.my_student_id()                           from public, anon;
revoke all on function public.my_student_grade()                        from public, anon;
revoke all on function public.my_student_board()                        from public, anon;
revoke all on function public.my_student_profile()                      from public, anon;
revoke all on function public.mark_password_changed()                   from public, anon;
revoke all on function public.homework_is_for_student(uuid, uuid)       from public, anon;
revoke all on function public.submit_homework(uuid, text[], text)       from public, anon;
revoke all on function public.check_rate_limit(text, integer, integer)  from public, anon, authenticated;
revoke all on function public.handle_new_user()                         from public, anon, authenticated;

grant execute on function public.auth_role()                            to authenticated;
grant execute on function public.is_staff()                             to authenticated;
grant execute on function public.is_admin()                             to authenticated;
grant execute on function public.my_student_id()                        to authenticated;
grant execute on function public.my_student_grade()                     to authenticated;
grant execute on function public.my_student_board()                     to authenticated;
grant execute on function public.my_student_profile()                   to authenticated;
grant execute on function public.mark_password_changed()                to authenticated;
grant execute on function public.homework_is_for_student(uuid, uuid)    to authenticated;
grant execute on function public.submit_homework(uuid, text[], text)    to authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- =====================================================================
-- Storage (private buckets; files are only ever shared through short-lived
-- signed links that the server creates after checking access)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials', 'materials', false, 26214400,
  array[
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('submissions', 'submissions', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "BM staff manage materials" on storage.objects;
create policy "BM staff manage materials" on storage.objects
  for all to authenticated
  using (bucket_id = 'materials' and (select public.is_staff()))
  with check (bucket_id = 'materials' and (select public.is_staff()));

drop policy if exists "BM staff manage submissions" on storage.objects;
create policy "BM staff manage submissions" on storage.objects
  for all to authenticated
  using (bucket_id = 'submissions' and (select public.is_staff()))
  with check (bucket_id = 'submissions' and (select public.is_staff()));

-- Students may only upload / read / remove files in their own folder:
-- submissions/<their student id>/<homework id>/<file>
drop policy if exists "BM students upload own submissions" on storage.objects;
create policy "BM students upload own submissions" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'submissions'
    and (storage.foldername(name))[1] = (select public.my_student_id())::text
  );

drop policy if exists "BM students read own submissions" on storage.objects;
create policy "BM students read own submissions" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'submissions'
    and (storage.foldername(name))[1] = (select public.my_student_id())::text
  );

drop policy if exists "BM students delete own submissions" on storage.objects;
create policy "BM students delete own submissions" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'submissions'
    and (storage.foldername(name))[1] = (select public.my_student_id())::text
  );
