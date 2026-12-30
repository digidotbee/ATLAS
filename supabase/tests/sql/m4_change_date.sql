-- M4: Change the date (D7, DATE-03). Saving new dates for a fixed or locked date keeps every
-- membership and availability answer and sends every RSVP back to pending, in the same save.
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

grant usage on schema tests to authenticated;
grant execute on all functions in schema tests to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test');

-- A fixed-date weekend and a date decision that was locked, each with three members: two RSVPs
-- and one who was removed. The locked one's members answered with days while it was voting.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins,
    schedule_start_date, schedule_end_date, schedule_start_time, rsvp_by, planning_data) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles',
    'fixed', 'planning', now(), 8, current_date + 30, current_date + 32, null, now() + interval '7 days', '{}'),
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Lake days', 'UTC',
    'decision', 'planning', now(), 8, current_date + 40, current_date + 41, '18:00', now() + interval '7 days', '{}');
insert into public.memberships (id, venture_id, display_name, request_key, status, rsvp, rsvp_at) values
  ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 'Ana', gen_random_uuid(), 'active', 'in', now()),
  ('71000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', 'Ben', gen_random_uuid(), 'active', 'out', now()),
  ('71000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', 'Cy', gen_random_uuid(), 'removed', 'in', now()),
  ('71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002', 'Dee', gen_random_uuid(), 'active', 'in', now()),
  ('71000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000002', 'Eli', gen_random_uuid(), 'active', null, null);
insert into public.availability (membership_id) values
  ('71000000-0000-4000-8000-000000000004'), ('71000000-0000-4000-8000-000000000005');
insert into public.availability_days (membership_id, day) values
  ('71000000-0000-4000-8000-000000000004', current_date + 40),
  ('71000000-0000-4000-8000-000000000005', current_date + 41);

-- The Planner's own saves go through write_venture, as the app's do.
create function tests.save(venture uuid, changes jsonb) returns void
language sql as $$
  select null::void from (select public.write_venture(to_jsonb(v) || changes, '[]', false)
    from public.ventures v where v.id = venture) saved;
$$;
create function tests.rsvps(venture uuid) returns text
language sql as $$
  select string_agg(display_name || '=' || coalesce(rsvp, 'pending') || '/' || status, ',' order by display_name)
    from public.memberships where venture_id = venture;
$$;
-- The app's roles can't call rsvp_open themselves.
create function tests.rsvps_open(venture uuid) returns boolean
language sql security definer as $$
  select public.rsvp_open(v) from public.ventures v where v.id = venture;
$$;
grant execute on all functions in schema tests to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
declare
  cabin uuid := '70000000-0000-4000-8000-000000000001';
  lake uuid := '70000000-0000-4000-8000-000000000002';
  deadline timestamptz := date_trunc('minute', now() + interval '9 days');
begin
  perform tests.save(cabin, '{"title":"Cabin weekend!"}');
  perform tests.ok(tests.rsvps(cabin) = 'Ana=in/active,Ben=out/active,Cy=in/removed',
    'DATE-03 an edit that keeps the dates keeps every RSVP');

  -- Change the RSVP date: the deadline moves on its own, and one that had passed opens RSVPs again.
  perform tests.save(cabin, jsonb_build_object('rsvp_by', now() - interval '1 day'));
  perform tests.ok(not tests.rsvps_open(cabin), 'CREW-08 RSVPs close at RSVP by');
  perform tests.save(cabin, jsonb_build_object('rsvp_by', deadline));
  perform tests.ok(tests.rsvps(cabin) = 'Ana=in/active,Ben=out/active,Cy=in/removed'
      and tests.rsvps_open(cabin) and (select rsvp_by = deadline from public.ventures where id = cabin),
    'CREW-08 a new RSVP by keeps every RSVP and opens RSVPs again');

  perform tests.save(cabin, jsonb_build_object('schedule_start_date', current_date + 37,
    'schedule_end_date', current_date + 39, 'rsvp_by', deadline));
  perform tests.ok(tests.rsvps(cabin) = 'Ana=pending/active,Ben=pending/active,Cy=pending/removed',
    'DATE-03 changing a fixed date sends every RSVP back to pending and keeps every membership');
  perform tests.ok((select rsvp_by = deadline and schedule_start_date = current_date + 37 from public.ventures where id = cabin),
    'DATE-03 the new dates and the new RSVP by save together');
  perform tests.ok(not exists (select from public.memberships where venture_id = cabin and rsvp_at is not null),
    'DATE-03 a reset RSVP keeps no answer time');
end;
$$;

-- Ana answers the new date; the same save arriving twice (a double tap) changes nothing more.
reset role;
update public.memberships set rsvp = 'in', rsvp_at = now() where id = '71000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
declare
  cabin uuid := '70000000-0000-4000-8000-000000000001';
  lake uuid := '70000000-0000-4000-8000-000000000002';
begin
  perform tests.save(cabin, jsonb_build_object('schedule_start_date', current_date + 37,
    'schedule_end_date', current_date + 39));
  perform tests.ok(tests.rsvps(cabin) = 'Ana=in/active,Ben=pending/active,Cy=pending/removed',
    'DATE-03 saving the same new date again changes it once, keeping RSVPs made since');

  perform tests.save(cabin, '{"schedule_start_time":"16:00"}');
  perform tests.ok(tests.rsvps(cabin) = 'Ana=pending/active,Ben=pending/active,Cy=pending/removed',
    'DATE-03 a new start time counts as a new date');

  perform tests.save(lake, jsonb_build_object('schedule_start_date', current_date + 41,
    'schedule_end_date', current_date + 42));
  perform tests.ok(tests.rsvps(lake) = 'Dee=pending/active,Eli=pending/active',
    'DATE-03 changing a locked date sends every RSVP back to pending');
  perform tests.ok((select count(*) = 2 from public.availability_days d
      join public.memberships m on m.id = d.membership_id where m.venture_id = lake),
    'DATE-03 changing a locked date keeps the days each person offered');
end;
$$;

-- A Venture that has started keeps its date and its RSVPs; other edits still save.
reset role;
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins,
    schedule_start_date, schedule_end_date, planning_data) values
  ('70000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'Last weekend', 'UTC',
    'fixed', 'planning', now(), 8, current_date - 2, current_date - 1, '{}');
insert into public.memberships (venture_id, display_name, request_key, rsvp, rsvp_at) values
  ('70000000-0000-4000-8000-000000000003', 'Fay', gen_random_uuid(), 'in', now());
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
declare
  past uuid := '70000000-0000-4000-8000-000000000003';
begin
  begin
    perform tests.save(past, jsonb_build_object('schedule_start_date', current_date + 5, 'schedule_end_date', current_date + 6));
    raise exception 'FAILED: DATE-03 a started Venture''s date can''t change (the save succeeded)';
  exception when sqlstate '23514' then
    raise notice 'ok - DATE-03 a started Venture''s date can''t change';
  end;
  perform tests.save(past, '{"title":"Last weekend, again"}');
  perform tests.ok(tests.rsvps(past) = 'Fay=in/active'
      and (select title from public.ventures where id = past) = 'Last weekend, again',
    'DATE-03 a started Venture keeps its RSVPs while other edits save');
end;
$$;

rollback;
