-- D15: usage events. Runs in one transaction and rolls back.
begin;
create schema tests;
create function tests.ok(passed boolean, name text) returns void
language plpgsql as $$
begin
  if passed is not true then raise exception 'FAILED: %', name; end if;
  raise notice 'ok - %', name;
end;
$$;
create table tests.saved (name text primary key, value text);
create function tests.get(n text) returns text language sql stable security definer as $$ select value from tests.saved where name = n $$;
create function tests.times(what text) returns bigint language sql stable security definer as $$ select count(*) from public.events where event = what $$;
grant usage on schema tests to anon, authenticated;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'maya@example.test'), ('00000000-0000-4000-8000-00000000000c', 'cora@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya'), ('00000000-0000-4000-8000-00000000000c', 'Cora');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, opt_in_by, max_opt_ins)
  values ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin', 'UTC', 'decision', 'voting', now(), now() + interval '9 days', 9);
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, schedule_start_date, schedule_end_date, rsvp_by)
  values ('a0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Dawn', 'UTC', 'fixed', 'planning', now(), 9,
    (now() at time zone 'UTC')::date + 20, (now() at time zone 'UTC')::date + 20, now() + interval '9 days');
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select 'a0000000-0000-4000-8000-000000000001', d || '/' || d, d, d from (select (now() at time zone 'UTC')::date + 20 as d) x;
insert into tests.saved select title, group_token from public.ventures;
insert into tests.saved values ('day', ((now() at time zone 'UTC')::date + 20)::text);

-- Off until the pilot starts.
select public.join_venture(tests.get('Cabin'), 'Early', array[tests.get('day')::date], gen_random_uuid());
select public.record_tap(tests.get('Cabin'), 'subscribe_tapped');
select tests.ok((select count(*) from public.events) = 0, 'D15 nothing is recorded before the pilot starts');
insert into public.pilot (starts_at, ends_at) values (now() - interval '1 day', now() + interval '60 days');

update public.ventures set card_theme = 'storm' where title = 'Cabin';
update public.ventures set card_theme = 'storm' where title = 'Cabin';
select tests.ok(tests.times('venture_shared') = 1, 'D15 the first share is recorded once');

set local role anon;
select public.join_venture(tests.get('Cabin'), 'Linda', array[tests.get('day')::date], gen_random_uuid(), 3);
select tests.ok(tests.times('joined') = 1 and tests.times('availability_submitted') = 1, 'D15 one answer for three people is one event of each kind');
reset role;
insert into tests.saved select 'linda', public.issue_member_token(m.id, m.venture_id) from public.memberships m where m.display_name = 'Linda';
select public.submit_availability(tests.get('linda'), array[]::date[]);
select tests.ok(tests.times('availability_submitted') = 2 and tests.times('joined') = 1, 'D15 a changed answer is recorded, and joins nobody');
insert into tests.saved select 'kai', public.rsvp_venture(tests.get('Dawn'), 'Kai', 'in', gen_random_uuid()) ->> 'token';
select tests.ok(tests.times('rsvp_submitted') = 1 and tests.times('joined') = 2, 'D15 an RSVP from the group link is recorded');
update public.memberships set sees_homes = true where display_name = 'Kai';
select tests.ok(tests.times('rsvp_submitted') = 1, 'D15 another change to an entry isn''t an RSVP');

-- Taps.
set local role anon;
select public.record_tap(tests.get('Dawn'), 'subscribe_tapped');
select public.record_tap(tests.get('Dawn'), 'subscribe_tapped');
select public.record_tap('nothing-answers-to-this', 'subscribe_tapped');
select tests.ok(tests.times('subscribe_tapped') = 1, 'D15 a double tap counts once, and an unknown link records nothing');
do $$ begin
  perform public.record_tap(tests.get('Dawn'), 'rsvp_submitted');
  raise exception 'FAILED: a page recorded an RSVP';
exception when invalid_parameter_value then raise notice 'ok - D15 a page can record only taps'; end $$;
do $$ begin
  perform 1 from public.events;
  raise exception 'FAILED: a visitor read the events';
exception when insufficient_privilege then raise notice 'ok - D15 nobody reads events through the API'; end $$;
do $$ begin
  perform public.record_event('joined', null);
  raise exception 'FAILED: a visitor wrote an event';
exception when insufficient_privilege then raise notice 'ok - D15 nobody writes events directly'; end $$;
reset role;
select tests.ok((select membership_id is null and venture_id is not null from public.events where event = 'subscribe_tapped'), 'CREW-11 a tap names the Venture and nobody in it');
select tests.ok((select array_agg(attname::text order by attnum) from pg_attribute where attrelid = 'public.events'::regclass and attnum > 0)
  = array['id', 'event', 'venture_id', 'membership_id', 'happened_at'], 'D15 an event holds IDs and a time, and nothing else');

-- Deleting.
select public.delete_answer(tests.get('kai'));
select tests.ok((select venture_id is null and membership_id is null from public.events where event = 'rsvp_submitted'), 'CREW-15 a deleted answer''s events lose their IDs');
select tests.ok((select venture_id is not null from public.events where event = 'subscribe_tapped'), 'CREW-15 and the Venture''s other events keep theirs');
update public.memberships set account_id = '00000000-0000-4000-8000-00000000000c' where display_name = 'Linda';
select public.erase_account('00000000-0000-4000-8000-00000000000c');
select tests.ok((select count(*) from public.events where event = 'availability_submitted' and venture_id is null and membership_id is null) = 2,
  'CREW-14 a deleted account''s events in other Crews lose their IDs');
select public.erase_account('00000000-0000-4000-8000-00000000000a');
select tests.ok((select bool_and(venture_id is null and membership_id is null) from public.events) and tests.times('joined') = 2 and tests.times('venture_shared') = 1,
  'CREW-14 a deleted Planner''s Ventures leave only totals');

-- The end.
select public.tidy_deletions();
select tests.ok(tests.times('joined') = 2, 'D15 events stay while the pilot runs');
update public.pilot set ends_at = now();
select public.record_event('joined', null);
select tests.ok(tests.times('joined') = 2, 'D15 nothing is recorded once it ends');
select public.tidy_deletions();
select tests.ok((select count(*) from public.events) = 0, 'D15 every event is deleted when the pilot ends');
rollback;
