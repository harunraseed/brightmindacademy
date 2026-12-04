-- =====================================================================
-- BrightMind Academy - update 4
-- Run once in Supabase > SQL Editor, AFTER 0003. Safe to re-run.
--
--   1. Cancelled classes: choose "not counted" (teacher cancelled) or
--      "counts as absent" (student missed), with an optional reason.
--   2. Compensation classes: an extra class can be linked to the
--      cancelled class it makes up for.
--   3. Tests are given to chosen students (like homework).
--   4. Worksheets stay shared with a grade + board, but chosen students
--      can be excluded from seeing them.
-- =====================================================================

-- 1. Cancellations ------------------------------------------------------
--    cancellation = 'excluded' -> not counted anywhere (default for old rows)
--    cancellation = 'absent'   -> counted in reports as an absent class
alter table public.class_sessions add column if not exists cancellation  text;
alter table public.class_sessions add column if not exists cancel_reason text;

alter table public.class_sessions drop constraint if exists class_sessions_cancellation_check;
alter table public.class_sessions
  add constraint class_sessions_cancellation_check
  check (cancellation is null or cancellation in ('excluded', 'absent'));

alter table public.class_sessions drop constraint if exists class_sessions_cancel_reason_check;
alter table public.class_sessions
  add constraint class_sessions_cancel_reason_check
  check (cancel_reason is null or char_length(cancel_reason) <= 500);

-- 2. Compensation classes ----------------------------------------------
alter table public.class_sessions
  add column if not exists compensates_session_id uuid references public.class_sessions (id) on delete set null;

create index if not exists class_sessions_compensates_idx
  on public.class_sessions (compensates_session_id)
  where compensates_session_id is not null;

-- 3. Tests for chosen students -------------------------------------------
--    null = everyone in the grade (+ board), kept for tests made before this update
alter table public.tests add column if not exists student_ids uuid[];
create index if not exists tests_student_ids_idx on public.tests using gin (student_ids);

-- 4. Worksheets: hide from chosen students -------------------------------
alter table public.worksheets add column if not exists excluded_student_ids uuid[] not null default '{}';

drop policy if exists "Students read class worksheets" on public.worksheets;
create policy "Students read class worksheets" on public.worksheets
  for select to authenticated
  using (
    (select public.my_student_id()) is not null
    and grade = (select public.my_student_grade())
    and (board is null or board = (select public.my_student_board()))
    and not ((select public.my_student_id()) = any (excluded_student_ids))
  );
