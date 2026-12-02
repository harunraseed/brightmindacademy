-- =====================================================================
-- BrightMind Academy - initial schema
-- Run this whole file once in Supabase Dashboard > SQL Editor
-- (or with `supabase db push` if you use the Supabase CLI).
-- It is safe to re-run: every object is created with IF NOT EXISTS /
-- CREATE OR REPLACE, and policies are dropped before being recreated.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Helper: keep updated_at fresh on every UPDATE
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. students
-- ---------------------------------------------------------------------
create table if not exists public.students (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null check (char_length(btrim(full_name)) between 2 and 120),
  grade          text not null check (grade in ('10th', '11th', '12th')),
  board          text not null default 'CBSE' check (board in ('CBSE', 'ICSE', 'State')),
  subjects       text[] not null default '{}',
  city_location  text,
  timezone       text not null default 'Asia/Kolkata',
  student_phone  text,
  parent_phone   text,
  gmeet_link     text check (gmeet_link is null or gmeet_link ~* '^https://'),
  fee_type       text not null default 'monthly' check (fee_type in ('monthly', 'per_session')),
  fee_amount     numeric(10, 2) not null default 0 check (fee_amount >= 0),
  status         text not null default 'active' check (status in ('active', 'paused', 'completed')),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists students_status_idx on public.students (status);
create index if not exists students_grade_idx  on public.students (grade);

drop trigger if exists students_set_updated_at on public.students;
create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. schedules  (recurring weekly slots, times are in the instructor's
--    timezone, e.g. Asia/Kolkata)
-- ---------------------------------------------------------------------
create table if not exists public.schedules (
  id                uuid primary key default gen_random_uuid(),
  student_id        uuid not null references public.students (id) on delete cascade,
  day_of_week       smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday
  start_time        time not null,
  duration_minutes  integer not null default 60 check (duration_minutes between 15 and 480),
  subject           text not null,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists schedules_student_idx on public.schedules (student_id);

drop trigger if exists schedules_set_updated_at on public.schedules;
create trigger schedules_set_updated_at
  before update on public.schedules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 3. class_sessions  (one row per actual class on the calendar)
--    schedule_id + occurrence_date link a generated session back to its
--    weekly slot, so re-generating never creates duplicates, even after
--    a session has been dragged to a new time.
-- ---------------------------------------------------------------------
create table if not exists public.class_sessions (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students (id) on delete cascade,
  schedule_id      uuid references public.schedules (id) on delete set null,
  occurrence_date  date,
  title            text not null,
  subject          text,
  start_datetime   timestamptz not null,
  end_datetime     timestamptz not null,
  gmeet_link       text,
  status           text not null default 'scheduled'
                   check (status in ('scheduled', 'completed', 'cancelled', 'rescheduled')),
  topic_covered    text,
  is_extra         boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint class_sessions_time_order check (end_datetime > start_datetime),
  constraint class_sessions_schedule_occurrence_key unique (schedule_id, occurrence_date)
);

create index if not exists class_sessions_start_idx         on public.class_sessions (start_datetime);
create index if not exists class_sessions_student_start_idx on public.class_sessions (student_id, start_datetime);
create index if not exists class_sessions_status_idx        on public.class_sessions (status);

drop trigger if exists class_sessions_set_updated_at on public.class_sessions;
create trigger class_sessions_set_updated_at
  before update on public.class_sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. fee_records  (one row per student per billing month)
-- ---------------------------------------------------------------------
create table if not exists public.fee_records (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.students (id) on delete cascade,
  billing_month   date not null check (billing_month = date_trunc('month', billing_month)::date),
  amount_due      numeric(10, 2) not null default 0 check (amount_due >= 0),
  amount_paid     numeric(10, 2) not null default 0 check (amount_paid >= 0),
  status          text not null default 'pending'
                  check (status in ('paid', 'pending', 'partial', 'overdue')),
  paid_date       date,
  payment_method  text check (payment_method is null or payment_method in ('UPI', 'Bank Transfer', 'Cash')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint fee_records_student_month_key unique (student_id, billing_month)
);

create index if not exists fee_records_month_idx  on public.fee_records (billing_month);
create index if not exists fee_records_status_idx on public.fee_records (status);

drop trigger if exists fee_records_set_updated_at on public.fee_records;
create trigger fee_records_set_updated_at
  before update on public.fee_records
  for each row execute function public.set_updated_at();

-- =====================================================================
-- Row-Level Security: only a signed-in user can read or write anything.
-- (Public sign-ups are disabled in the dashboard, so the only signed-in
--  user is the instructor account you create by hand.)
-- =====================================================================
alter table public.students       enable row level security;
alter table public.schedules      enable row level security;
alter table public.class_sessions enable row level security;
alter table public.fee_records    enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['students', 'schedules', 'class_sessions', 'fee_records'] loop
    execute format('drop policy if exists "Authenticated full access" on public.%I', t);
    execute format(
      'create policy "Authenticated full access" on public.%I
         for all
         using ((select auth.role()) = ''authenticated'')
         with check ((select auth.role()) = ''authenticated'')',
      t
    );
    -- Belt and braces: the anonymous role gets no table privileges at all.
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;

-- =====================================================================
-- Functions (SECURITY INVOKER, so RLS above still applies)
-- =====================================================================

-- Create class_sessions for the next p_days days from each active weekly
-- schedule. Idempotent: existing (schedule_id, occurrence_date) rows are
-- left alone, so it is safe to call as often as you like.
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
  cross join generate_series(v_today::timestamp, (v_today + (p_days - 1))::timestamp, interval '1 day') as d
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

-- Save a student, their weekly schedule and their upcoming sessions in
-- ONE transaction. p_student is the student row as JSON (include "id" to
-- update), p_schedules is a JSON array of schedule rows (include "id" for
-- rows that already exist; rows left out are deleted).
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
  v_keep    uuid[];
  r         jsonb;
begin
  if v_id is null then
    insert into public.students (
      full_name, grade, board, subjects, city_location, timezone,
      student_phone, parent_phone, gmeet_link, fee_type, fee_amount, status, notes
    ) values (
      btrim(p_student ->> 'full_name'),
      p_student ->> 'grade',
      coalesce(p_student ->> 'board', 'CBSE'),
      coalesce(array(select jsonb_array_elements_text(p_student -> 'subjects')), '{}'),
      nullif(btrim(p_student ->> 'city_location'), ''),
      coalesce(nullif(p_student ->> 'timezone', ''), 'Asia/Kolkata'),
      nullif(btrim(p_student ->> 'student_phone'), ''),
      nullif(btrim(p_student ->> 'parent_phone'), ''),
      v_link,
      coalesce(p_student ->> 'fee_type', 'monthly'),
      coalesce((p_student ->> 'fee_amount')::numeric, 0),
      v_status,
      nullif(btrim(p_student ->> 'notes'), '')
    )
    returning id into v_id;
  else
    update public.students set
      full_name     = btrim(p_student ->> 'full_name'),
      grade         = p_student ->> 'grade',
      board         = coalesce(p_student ->> 'board', 'CBSE'),
      subjects      = coalesce(array(select jsonb_array_elements_text(p_student -> 'subjects')), '{}'),
      city_location = nullif(btrim(p_student ->> 'city_location'), ''),
      timezone      = coalesce(nullif(p_student ->> 'timezone', ''), 'Asia/Kolkata'),
      student_phone = nullif(btrim(p_student ->> 'student_phone'), ''),
      parent_phone  = nullif(btrim(p_student ->> 'parent_phone'), ''),
      gmeet_link    = v_link,
      fee_type      = coalesce(p_student ->> 'fee_type', 'monthly'),
      fee_amount    = coalesce((p_student ->> 'fee_amount')::numeric, 0),
      status        = v_status,
      notes         = nullif(btrim(p_student ->> 'notes'), '')
    where id = v_id;

    if not found then
      raise exception 'Student % not found', v_id using errcode = 'P0002';
    end if;
  end if;

  -- 1. Clear future auto-generated sessions that have not been touched.
  --    Completed, cancelled and rescheduled sessions are kept as history.
  delete from public.class_sessions
  where student_id = v_id
    and schedule_id is not null
    and status = 'scheduled'
    and start_datetime > now();

  -- 2. Remove weekly slots that are no longer in the form.
  select coalesce(array_agg(nullif(x ->> 'id', '')::uuid), '{}')
    into v_keep
  from jsonb_array_elements(coalesce(p_schedules, '[]'::jsonb)) as x
  where nullif(x ->> 'id', '') is not null;

  delete from public.schedules
  where student_id = v_id
    and not (id = any (v_keep));

  -- 3. Update kept slots, insert new ones.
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

  -- 4. Keep the Meet link on upcoming sessions in sync with the profile.
  update public.class_sessions
     set gmeet_link = v_link
   where student_id = v_id
     and start_datetime > now()
     and status in ('scheduled', 'rescheduled');

  -- 5. Re-create the next 4 weeks of classes (only for active students).
  if v_status = 'active' then
    perform public.generate_upcoming_sessions(v_id, 28, p_tz);
  end if;

  return v_id;
end;
$$;

-- Create a pending fee record for every active student for one month.
-- Monthly students owe their fixed fee; per-session students owe
-- fee x number of non-cancelled classes in that month.
-- Also flags unpaid records from earlier months as overdue.
-- Returns how many new records were created.
create or replace function public.generate_monthly_fees(
  p_month date,
  p_tz    text default 'Asia/Kolkata'
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_month      date := date_trunc('month', p_month)::date;
  v_next       date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_this_month date := date_trunc('month', (now() at time zone p_tz))::date;
  v_inserted   integer;
begin
  insert into public.fee_records (student_id, billing_month, amount_due, amount_paid, status)
  select
    st.id,
    v_month,
    case
      when st.fee_type = 'monthly' then st.fee_amount
      else st.fee_amount * (
        select count(*)
        from public.class_sessions cs
        where cs.student_id = st.id
          and cs.status <> 'cancelled'
          and cs.start_datetime >= (v_month::timestamp at time zone p_tz)
          and cs.start_datetime <  (v_next::timestamp  at time zone p_tz)
      )
    end,
    0,
    'pending'
  from public.students st
  where st.status = 'active'
  on conflict (student_id, billing_month) do nothing;

  get diagnostics v_inserted = row_count;

  update public.fee_records
     set status = 'overdue'
   where billing_month < v_this_month
     and status in ('pending', 'partial');

  return v_inserted;
end;
$$;

revoke all on function public.generate_upcoming_sessions(uuid, integer, text)    from public, anon;
revoke all on function public.save_student_with_schedules(jsonb, jsonb, text)  from public, anon;
revoke all on function public.generate_monthly_fees(date, text)                from public, anon;
grant execute on function public.generate_upcoming_sessions(uuid, integer, text)   to authenticated;
grant execute on function public.save_student_with_schedules(jsonb, jsonb, text) to authenticated;
grant execute on function public.generate_monthly_fees(date, text)               to authenticated;

-- =====================================================================
-- Realtime: lets the calendar refresh instantly when sessions change
-- (e.g. you mark a class completed from your phone while the calendar
--  is open on your laptop).
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'class_sessions'
     ) then
    alter publication supabase_realtime add table public.class_sessions;
  end if;
end;
$$;
