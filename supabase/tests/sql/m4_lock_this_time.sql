-- M4 part 3 tests: Lock this time (DATE-03, CREW-08) and the RSVP after it (DATE-04).
-- Runs in one transaction and rolls back. Each check prints "ok - <name>" or stops the run.

begin;

create schema tests;

create function tests.ok(passed boolean, name text) returns void
language plpgsql as $$
begin
  if passed is not true then
    raise exception 'FAILED: %', name;
  end if;
  raise notice 'ok - %', name;
end;
$$;

create function tests.fails(statement text, expected_state text, name text) returns void
language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> expected_state then
      raise exception 'FAILED: % (expected error %, got %: %)', name, expected_state, sqlstate, sqlerrm;
    end if;
    raise notice 'ok - %', name;
    return;
  end;
  raise exception 'FAILED: % (the statement succeeded)', name;
end;
$$;

grant usage on schema tests to anon, authenticated;

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez');

-- 1: locked early. 2: locked after Opt in by. 3: filled, then locked. 4: starts in two days. 5: never locked, past Opt in by.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data)
  select ('80000000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-4000-8000-00000000000a', 'Venture ' || n,
    'America/Los_Angeles', 'decision', 'voting', now(), case when n = 3 then 1 else 5 end, now() + interval '3 days', '{}'
  from generate_series(1, 5) n;
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '80000000%';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select id, (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34
  from public.ventures where id::text like '80000000%';

-- The Planner's saves go through write_venture, as the app's do: a lock sends no proposed runs.
create function tests.lock(n integer, starts date, ends date, deadline timestamptz, start_time text default null) returns void
language sql as $$
  select null::void from (select public.write_venture(to_jsonb(v) || jsonb_build_object('status', 'planning',
      'schedule_start_date', starts, 'schedule_end_date', ends, 'schedule_start_time', start_time, 'rsvp_by', deadline), '[]', false)
    from public.ventures v where v.id = ('80000000-0000-4000-8000-00000000000' || n)::uuid) saved;
$$;
-- 11:59 PM in the Venture's time zone, as the app saves RSVP by.
create function tests.day_end(d date) returns timestamptz
language sql as $$ select (d + time '23:59') at time zone 'America/Los_Angeles'; $$;
create function tests.today() returns date
language sql as $$ select (now() at time zone 'America/Los_Angeles')::date; $$;
grant execute on all functions in schema tests to anon, authenticated;

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare
  key uuid := '81000000-0000-4000-8000-000000000001';
  r jsonb;
begin
  r := public.join_venture((select value from tests.saved where name = 'v1'), 'Ana', array[current_date + 31], key);
  insert into tests.saved values ('ana', r ->> 'token');
  r := public.join_venture((select value from tests.saved where name = 'v1'), 'Ben', '{}', gen_random_uuid());
  insert into tests.saved values ('ben', r ->> 'token');
  perform public.join_venture((select value from tests.saved where name = 'v2'), 'Bo', array[current_date + 31], gen_random_uuid());
  perform public.join_venture((select value from tests.saved where name = 'v3'), 'Cy', array[current_date + 31], gen_random_uuid());
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select tests.fails($sql$select tests.lock(1, current_date + 30, current_date + 32, tests.day_end(current_date + 28))$sql$, '23514',
  'CREW-08 the server refuses an RSVP by later than three days before the start');
select tests.fails($sql$select tests.lock(1, current_date + 30, current_date + 32, now() - interval '1 minute')$sql$, '23514',
  'CREW-08 the server refuses an RSVP by that has passed');
select tests.ok((select status = 'voting' and schedule_start_date is null and rsvp_by is null and locked_at is null
    from public.ventures where id = '80000000-0000-4000-8000-000000000001')
    and exists (select from public.candidate_windows where venture_id = '80000000-0000-4000-8000-000000000001'),
  'DATE-03 a refused lock changes nothing');

select tests.lock(1, current_date + 30, current_date + 32, tests.day_end(current_date + 27));
select tests.ok((select status = 'planning' and schedule_start_date = current_date + 30 and schedule_end_date = current_date + 32
      and rsvp_by = tests.day_end(current_date + 27) and locked_at is not null
    from public.ventures where id = '80000000-0000-4000-8000-000000000001'),
  'DATE-03 the dates, RSVP by and the move to planning save together, with the latest RSVP by allowed');
select tests.ok((select count(*) from public.availability_days) = 3 and not exists (select from public.memberships where rsvp is not null),
  'DATE-04 a lock keeps the days people offered and leaves every RSVP pending');

-- Only the server sets locked_at.
update public.ventures set locked_at = now() - interval '1 year' where id = '80000000-0000-4000-8000-000000000001';
select tests.ok((select locked_at > now() - interval '1 day' from public.ventures where id = '80000000-0000-4000-8000-000000000001'),
  'DATE-03 a client can''t change when the date was locked');

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare
  v1 text := (select value from tests.saved where name = 'v1');
  card jsonb := public.invitation(v1);
begin
  perform tests.ok(card -> 'dated' ->> 'start' = (current_date + 30)::text and (card ->> 'rsvp_open')::boolean
      and (card ->> 'rsvp_by')::timestamptz = tests.day_end(current_date + 27),
    'DATE-04 the original link opens the locked date with RSVP by');
  perform tests.ok(card ->> 'state' = 'closed' and card ->> 'closed_reason' = 'lock',
    'DATE-03 an early lock closes joining, and the invitation says why');
  perform tests.ok(public.join_venture(v1, 'Dee', '{}', gen_random_uuid()) ->> 'outcome' = 'closed'
      and public.rsvp_venture(v1, 'Dee', 'in', gen_random_uuid()) ->> 'outcome' = 'closed',
    'DATE-03 after an early lock no one new can join');
  perform tests.ok(public.submit_availability((select value from tests.saved where name = 'ana'), '{}') ->> 'outcome' = 'closed',
    'DATE-03 an early lock closes availability at once');
  perform public.join_venture(v1, 'Ana', '{}', '81000000-0000-4000-8000-000000000001');
  perform tests.ok(jsonb_array_length(public.my_response((select value from tests.saved where name = 'ana')) -> 'days') = 1,
    'DATE-03 a repeated first answer after the lock keeps the days already saved');
  perform tests.ok(public.submit_rsvp((select value from tests.saved where name = 'ana'), 'in') ->> 'outcome' = 'updated'
      and public.submit_rsvp((select value from tests.saved where name = 'ben'), 'out') ->> 'outcome' = 'updated',
    'DATE-04 everyone who answered can RSVP, None of these work included');
end;
$$;

-- The same lock arriving twice (a double tap) locks once and keeps RSVPs made since.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.lock(1, current_date + 30, current_date + 32, tests.day_end(current_date + 27));
select tests.ok((select count(*) from public.memberships where rsvp is not null) = 2, 'DATE-03 a double-tapped lock locks once');

-- Opt in by passed before Venture 2's lock; it passes after Venture 1's; Venture 5 never locks.
update public.ventures set opt_in_by = now() - interval '1 hour' where id in
  ('80000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000005');
select tests.lock(2, current_date + 30, current_date + 30, tests.day_end(current_date + 7));
select tests.lock(3, current_date + 30, current_date + 30, tests.day_end(current_date + 7));

-- Venture 4 starts too soon for a day to pick, so only its start works as RSVP by.
select tests.fails($sql$select tests.lock(4, tests.today() + 2, tests.today() + 2, (tests.today() + 1 + time '12:00') at time zone 'America/Los_Angeles', '19:00')$sql$, '23514',
  'CREW-08 with a start less than three days away, an earlier RSVP by is refused');
select tests.lock(4, tests.today() + 2, tests.today() + 2, (tests.today() + 2 + time '19:00') at time zone 'America/Los_Angeles', '19:00');
select tests.ok((select rsvp_by = (tests.today() + 2 + time '19:00') at time zone 'America/Los_Angeles'
    from public.ventures where id = '80000000-0000-4000-8000-000000000004'),
  'CREW-08 with a start less than three days away, RSVP by is the start');

-- Venture 6 is locked for tomorrow without a start time: RSVP by is the end of that day.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data)
  values ('80000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-00000000000a', 'Venture 6',
    'America/Los_Angeles', 'decision', 'voting', now(), 5, now() + interval '1 hour', '{}');
select tests.lock(6, tests.today() + 1, tests.today() + 1, tests.day_end(tests.today() + 1));
select tests.ok((select rsvp_by = tests.day_end(tests.today() + 1) from public.ventures where id = '80000000-0000-4000-8000-000000000006'),
  'CREW-08 without a start time, a date too soon to pick a day takes RSVPs until it ends');

-- A tab open since before this release locks without RSVP by; it still saves.
update public.ventures set status = 'planning', schedule_start_date = current_date + 30, schedule_end_date = current_date + 30
  where id = '80000000-0000-4000-8000-000000000005';
update public.ventures set status = 'voting', schedule_start_date = null, schedule_end_date = null
  where id = '80000000-0000-4000-8000-000000000005';
select tests.ok((select locked_at is null from public.ventures where id = '80000000-0000-4000-8000-000000000005'),
  'DATE-02 reopening voting clears the lock');

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok(public.invitation((select value from tests.saved where name = 'v2')) ->> 'closed_reason' = 'cutoff'
    and public.invitation((select value from tests.saved where name = 'v5')) ->> 'closed_reason' = 'cutoff',
  'DATE-02 after Opt in by passes, the invitation says the cutoff closed it, locked later or not');
select tests.ok(public.invitation((select value from tests.saved where name = 'v3')) ->> 'state' = 'full',
  'CREW-04 a Venture that filled keeps the full message after its lock');

rollback;
