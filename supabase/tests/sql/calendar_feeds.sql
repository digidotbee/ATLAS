-- Calendar reminders (CREW-11, CREW-12). Runs in one transaction and rolls back.
begin;
create schema tests;
create function tests.ok(passed boolean, name text) returns void
language plpgsql as $$
begin
  if passed is not true then raise exception 'FAILED: %', name; end if;
  raise notice 'ok - %', name;
end;
$$;
create function tests.as(who text) returns void language sql as $$ select set_config('request.jwt.claims',
  case when who is null then '' else jsonb_build_object('sub', '00000000-0000-4000-8000-00000000000' || who, 'role', 'authenticated')::text end, true); $$;
grant usage on schema tests to anon, authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'maya@example.test'), ('00000000-0000-4000-8000-00000000000b', 'pat@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya SECRETLAST');
insert into public.ventures (id, planner_id, title, destination, brief_notes, planning_data, time_zone, schedule_mode, status, launched_at, max_opt_ins,
    schedule_start_date, schedule_end_date, schedule_start_time, schedule_end_time, rsvp_by, opt_in_by) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin', 'SECRET place', 'SECRET brief', '{"notes":"SECRET"}', 'Pacific/Honolulu', 'fixed', 'planning', now(), 8,
    current_date + 30, current_date + 32, '16:00', '11:00', now() + interval '20 days', null),
  ('a0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Open', '', '', '{}', 'UTC', 'decision', 'voting', now(), 8,
    null, null, null, null, null, now() + interval '5 days'),
  ('a0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'Draft', '', '', '{}', 'UTC', 'fixed', 'planning', null, null,
    current_date + 9, null, null, null, null, null);
create temp table links as select id, group_token from public.ventures;
create temp table mine (token text);
grant select on links to anon, authenticated;
grant select, insert on mine to anon, authenticated;

select tests.ok(not exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['select', 'insert', 'update', 'delete']) p
  where has_table_privilege(r, 'public.calendar_feeds', p)), 'CREW-11 nobody reads calendar addresses directly');
select tests.ok(not has_function_privilege('anon', 'public.planner_calendar(uuid)', 'execute'), 'CREW-12 a guest can’t make a Planner’s calendar');

set local role anon;
select tests.ok((f ->> 'title', f ->> 'planner', f ->> 'start_time', f ->> 'end_time', f ->> 'time_zone') = ('Cabin', 'Maya', '16:00', '11:00', 'Pacific/Honolulu')
    and f ->> 'rsvp_by' is not null and f ->> 'opt_in_by' is null, 'CREW-11 a dated Venture’s calendar has its dates, times and RSVP by')
  from (select public.calendar_feed(group_token) f from links where id::text like '%1') x;
select tests.ok(f::text not like '%SECRET%' and f -> 'venture_id' = 'null'::jsonb and f::text not like '%a0000000%',
    'CREW-11 no place, brief, plan, last name or Venture ID')
  from (select public.calendar_feed(group_token) f from links where id::text like '%1') x;
select tests.ok(f ->> 'opt_in_by' is not null and f ->> 'start' is null, 'CREW-11 before the lock it has only Pick your dates by')
  from (select public.calendar_feed(group_token) f from links where id::text like '%2') x;
select tests.ok(public.calendar_feed('nosuchtokennosuchtoken') is null, 'CREW-11 an unknown address holds nothing');
select tests.ok(public.calendar_feed((select group_token from links where id::text like '%3')) is null, 'CREW-11 a draft has no calendar');
reset role;

select tests.as('b');
set local role authenticated;
do $$ begin
  perform public.planner_calendar('a0000000-0000-4000-8000-000000000001');
  raise exception 'FAILED: CREW-12 someone else made the Planner’s calendar';
exception when insufficient_privilege then raise notice 'ok - CREW-12 only the Planner can make their calendar'; end $$;
reset role;

select tests.as('a');
set local role authenticated;
insert into mine select public.planner_calendar('a0000000-0000-4000-8000-000000000001');
reset role;
select tests.ok(length(token) = 64 and not exists (select 1 from public.calendar_feeds f where f.token_digest = token), 'CREW-12 only a digest of the address is kept') from mine;
select tests.as(null);
set local role anon;
select tests.ok(public.calendar_feed(token) ->> 'venture_id' = 'a0000000-0000-4000-8000-000000000001', 'CREW-12 the Planner’s calendar opens the Venture') from mine;
reset role;

select tests.as('a');
set local role authenticated;
select count(public.planner_calendar('a0000000-0000-4000-8000-000000000001')) from generate_series(1, 30);
reset role;
select tests.ok(count(*) <= 20, 'CREW-12 at most 20 addresses are kept') from public.calendar_feeds;

update public.ventures set cancelled_at = now() where id = 'a0000000-0000-4000-8000-000000000002';
select tests.ok((public.calendar_feed(group_token) ->> 'cancelled')::boolean, 'CREW-13 a cancelled Venture’s calendar says so') from links where id::text like '%2';
-- Deleting the Venture, as deleting its Planner's account does (CREW-14).
delete from public.ventures where id = 'a0000000-0000-4000-8000-000000000001';
select tests.ok(public.calendar_feed((select group_token from links where id::text like '%1')) is null and public.calendar_feed((select token from mine)) is null
  and not exists (select 1 from public.calendar_feeds), 'CREW-14 both calendars go with the Venture');
rollback;
