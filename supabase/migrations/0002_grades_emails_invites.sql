-- =====================================================================
-- BrightMind Academy - update 2
-- Run this once in Supabase > SQL Editor, AFTER 0001_init.sql.
-- Safe to re-run.
--
-- What it changes:
--   1. Grades 1st to 12th are allowed (was only 10th, 11th, 12th).
--   2. New student fields: student_email, parent_email, invite_parent, invite_student.
--   3. Classes are now created until the end of the current month (or 4 weeks
--      ahead, whichever is later), so "planned classes this month" is complete.
--   4. save_student_with_schedules() saves the new fields.
-- =====================================================================

-- 1. Grades -----------------------------------------------------------
alter table public.students drop constraint if exists students_grade_check;
alter table public.students
  add constraint students_grade_check
  check (grade in ('1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th'));

-- 2. Emails + invite preferences ----------------------------------------
alter table public.students add column if not exists student_email  text;
alter table public.students add column if not exists parent_email   text;
alter table public.students add column if not exists invite_parent  boolean not null default false;
alter table public.students add column if not exists invite_student boolean not null default false;

alter table public.students drop constraint if exists students_student_email_check;
alter table public.students
  add constraint students_student_email_check
  check (student_email is null or student_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

alter table public.students drop constraint if exists students_parent_email_check;
alter table public.students
  add constraint students_parent_email_check
  check (parent_email is null or parent_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- Helps the "planned vs conducted this month" counts.
create index if not exists class_sessions_student_status_idx
  on public.class_sessions (student_id, status, start_datetime);

-- 3. Generate classes through the end of the current month ---------------
create or replace function public.generate_upcoming_sessions(
  p_student_id uuid default null,
  p_days       integer default 28,
  p_tz         text default 'Asia/Kolkata'
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_today    date := (now() at time zone p_tz)::date;
  v_last     date := greatest(
                       v_today + (p_days - 1),
                       (date_trunc('month', v_today) + interval '1 month - 1 day')::date
                     );
  v_inserted integer;
begin
  insert into public.class_sessions (
    student_id, schedule_id, occurrence_date, title, subject,
    start_datetime, end_datetime, gmeet_link, status, is_extra
  )
  select
    s.student_id,
    s.id,
    d::date,
    s.subject || ' - ' || st.full_name,
    s.subject,
    (d::date + s.start_time) at time zone p_tz,
    ((d::date + s.start_time) at time zone p_tz) + make_interval(mins => s.duration_minutes),
    st.gmeet_link,
    'scheduled',
    false
  from public.schedules s
  join public.students st on st.id = s.student_id
  cross join generate_series(v_today::timestamp, v_last::timestamp, interval '1 day') as d
  where s.is_active
    and st.status = 'active'
    and (p_student_id is null or s.student_id = p_student_id)
    and extract(dow from d)::int = s.day_of_week
    and ((d::date + s.start_time) at time zone p_tz) > now()
  on conflict (schedule_id, occurrence_date) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

-- 4. Save student (now with emails + invite preferences) -----------------
create or replace function public.save_student_with_schedules(
  p_student   jsonb,
  p_schedules jsonb,
  p_tz        text default 'Asia/Kolkata'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id      uuid := nullif(p_student ->> 'id', '')::uuid;
  v_status  text := coalesce(p_student ->> 'status', 'active');
  v_link    text := nullif(btrim(p_student ->> 'gmeet_link'), '');
  v_old_link text;
  v_keep    uuid[];
  r         jsonb;
begin
  if v_id is null then
    insert into public.students (
      full_name, grade, board, subjects, city_location, timezone,
      student_phone, parent_phone, student_email, parent_email,
      invite_parent, invite_student,
      gmeet_link, fee_type, fee_amount, status, notes
    ) values (
      btrim(p_student ->> 'full_name'),
      p_student ->> 'grade',
      coalesce(p_student ->> 'board', 'CBSE'),
      coalesce(array(select jsonb_array_elements_text(p_student -> 'subjects')), '{}'),
      nullif(btrim(p_student ->> 'city_location'), ''),
      coalesce(nullif(p_student ->> 'timezone', ''), 'Asia/Kolkata'),
      nullif(btrim(p_student ->> 'student_phone'), ''),
      nullif(btrim(p_student ->> 'parent_phone'), ''),
      nullif(lower(btrim(p_student ->> 'student_email')), ''),
      nullif(lower(btrim(p_student ->> 'parent_email')), ''),
      coalesce((p_student ->> 'invite_parent')::boolean, false),
      coalesce((p_student ->> 'invite_student')::boolean, false),
      v_link,
      coalesce(p_student ->> 'fee_type', 'monthly'),
      coalesce((p_student ->> 'fee_amount')::numeric, 0),
      v_status,
      nullif(btrim(p_student ->> 'notes'), '')
    )
    returning id into v_id;
  else
    select gmeet_link into v_old_link from public.students where id = v_id;

    update public.students set
      full_name      = btrim(p_student ->> 'full_name'),
      grade          = p_student ->> 'grade',
      board          = coalesce(p_student ->> 'board', 'CBSE'),
      subjects       = coalesce(array(select jsonb_array_elements_text(p_student -> 'subjects')), '{}'),
      city_location  = nullif(btrim(p_student ->> 'city_location'), ''),
      timezone       = coalesce(nullif(p_student ->> 'timezone', ''), 'Asia/Kolkata'),
      student_phone  = nullif(btrim(p_student ->> 'student_phone'), ''),
      parent_phone   = nullif(btrim(p_student ->> 'parent_phone'), ''),
      student_email  = nullif(lower(btrim(p_student ->> 'student_email')), ''),
      parent_email   = nullif(lower(btrim(p_student ->> 'parent_email')), ''),
      invite_parent  = coalesce((p_student ->> 'invite_parent')::boolean, false),
      invite_student = coalesce((p_student ->> 'invite_student')::boolean, false),
      gmeet_link     = v_link,
      fee_type       = coalesce(p_student ->> 'fee_type', 'monthly'),
      fee_amount     = coalesce((p_student ->> 'fee_amount')::numeric, 0),
      status         = v_status,
      notes          = nullif(btrim(p_student ->> 'notes'), '')
    where id = v_id;

    if not found then
      raise exception 'Student % not found', v_id using errcode = 'P0002';
    end if;
  end if;

  -- Clear future auto-generated classes that have not been touched.
  -- Classes given their own Meet link from the calendar are kept.
  delete from public.class_sessions
  where student_id = v_id
    and schedule_id is not null
    and status = 'scheduled'
    and start_datetime > now()
    and (gmeet_link is null or gmeet_link is not distinct from v_old_link);

  -- Remove weekly slots that are no longer in the form.
  select coalesce(array_agg(nullif(x ->> 'id', '')::uuid), '{}')
    into v_keep
  from jsonb_array_elements(coalesce(p_schedules, '[]'::jsonb)) as x
  where nullif(x ->> 'id', '') is not null;

  delete from public.schedules
  where student_id = v_id
    and not (id = any (v_keep));

  -- Update kept slots, insert new ones.
  for r in select * from jsonb_array_elements(coalesce(p_schedules, '[]'::jsonb)) loop
    if nullif(r ->> 'id', '') is not null then
      update public.schedules set
        day_of_week      = (r ->> 'day_of_week')::smallint,
        start_time       = (r ->> 'start_time')::time,
        duration_minutes = (r ->> 'duration_minutes')::integer,
        subject          = btrim(r ->> 'subject'),
        is_active        = coalesce((r ->> 'is_active')::boolean, true)
      where id = (r ->> 'id')::uuid
        and student_id = v_id;
    else
      insert into public.schedules (student_id, day_of_week, start_time, duration_minutes, subject, is_active)
      values (
        v_id,
        (r ->> 'day_of_week')::smallint,
        (r ->> 'start_time')::time,
        (r ->> 'duration_minutes')::integer,
        btrim(r ->> 'subject'),
        coalesce((r ->> 'is_active')::boolean, true)
      );
    end if;
  end loop;

  -- Keep the Meet link on upcoming classes in sync with the profile.
  -- Classes that were given their own link from the calendar keep it.
  update public.class_sessions
     set gmeet_link = v_link
   where student_id = v_id
     and start_datetime > now()
     and status in ('scheduled', 'rescheduled')
     and (gmeet_link is null or gmeet_link is not distinct from v_old_link);

  if v_status = 'active' then
    perform public.generate_upcoming_sessions(v_id, 28, p_tz);
  end if;

  return v_id;
end;
$$;

revoke all on function public.generate_upcoming_sessions(uuid, integer, text)    from public, anon;
revoke all on function public.save_student_with_schedules(jsonb, jsonb, text)  from public, anon;
grant execute on function public.generate_upcoming_sessions(uuid, integer, text)   to authenticated;
grant execute on function public.save_student_with_schedules(jsonb, jsonb, text) to authenticated;
