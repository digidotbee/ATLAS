-- One answer for several people. Runs in one transaction and rolls back.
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
-- Days from today, so the test never ages.
create function tests.day(n integer) returns date language sql stable as $$ select (now() at time zone 'UTC')::date + n $$;
create table tests.saved (name text primary key, value text);
grant usage on schema tests to anon, authenticated;
grant all on tests.saved to anon, authenticated;
create function tests.get(n text) returns text language sql stable as $$ select value from tests.saved where name = n $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'maya@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'cora@example.test'), ('00000000-0000-4000-8000-00000000000d', 'dee@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya'),
  ('00000000-0000-4000-8000-00000000000c', 'Cora'), ('00000000-0000-4000-8000-00000000000d', 'Dee');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, opt_in_by, max_opt_ins)
  values ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin', 'UTC', 'decision', 'voting', now(), now() + interval '9 days', 6);
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, schedule_start_date, schedule_end_date, rsvp_by)
  values ('a0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Dawn', 'UTC', 'fixed', 'planning', now(), 5, tests.day(20), tests.day(22), tests.day(10));
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  values ('a0000000-0000-4000-8000-000000000001', tests.day(20) || '/' || tests.day(24), tests.day(20), tests.day(24));
insert into tests.saved select title, group_token from public.ventures;
create function tests.taken(t text) returns integer language sql stable security definer as $$ select public.spots_taken(v) from public.ventures v where v.title = t $$;
create function tests.vote(who text, people integer, days date[] default array[tests.day(21)]) returns jsonb language sql as $$
  select public.join_venture(tests.get('Cabin'), who, days, gen_random_uuid(), people) $$;
create function tests.rsvp(who text, people integer, answer text default 'in') returns jsonb language sql as $$
  select public.rsvp_venture(tests.get('Dawn'), who, answer, gen_random_uuid(), people) $$;

-- A date vote for several people.
select tests.as(null);
set local role anon;
insert into tests.saved select 'linda', tests.vote('Linda', 3) ->> 'token';
select tests.ok(tests.taken('Cabin') = 3, 'CREW-04 an answer for three takes three spots');
select tests.ok(public.my_response(tests.get('linda')) @> '{"party": 3, "room": 6}', 'CREW-06 the answer keeps its number, and the room it could grow into');
select tests.ok(public.invitation(tests.get('Cabin')) @> '{"state": "open", "room": 3}', 'CREW-04 a new visitor sees the spots left');
select tests.ok(tests.vote('Ben', 4) = '{"outcome": "crowded", "room": 3}' and tests.taken('Cabin') = 3, 'CREW-04 a group larger than the spots left joins nobody');
-- A page from before the number existed names none.
insert into tests.saved select 'ben', public.join_venture(tests.get('Cabin'), 'Ben', array[tests.day(20)], gen_random_uuid()) ->> 'token';
select tests.ok(tests.taken('Cabin') = 4, 'CREW-04 an answer with no number counts one person');
select public.submit_availability(tests.get('linda'), array[tests.day(22)]);
select tests.ok(public.my_response(tests.get('linda')) @> '{"party": 3}', 'CREW-06 changing days without a number keeps the one saved');
select tests.ok(public.submit_availability(tests.get('linda'), array[tests.day(23)], 6) = '{"outcome": "crowded", "room": 5}'
  and public.my_response(tests.get('linda')) -> 'days' = jsonb_build_array(tests.day(22)), 'CREW-04 a number past the spots left changes nothing, the days included');
select public.submit_availability(tests.get('linda'), array[tests.day(22)], 5);
select tests.ok(public.invitation(tests.get('Cabin')) ->> 'state' = 'full', 'CREW-04 raising the number can fill the Venture');
select public.submit_availability(tests.get('linda'), array[]::date[], 5);
select tests.ok(public.my_response(tests.get('linda')) @> '{"party": 1}' and tests.taken('Cabin') = 2, 'CREW-06 None of these work holds one spot');
do $$ begin
  perform public.submit_availability(tests.get('linda'), array[tests.day(22)], 0);
  raise exception 'FAILED: zero people was accepted';
exception when invalid_parameter_value then raise notice 'ok - CREW-06 an answer covers at least one person'; end $$;
select public.submit_availability(tests.get('linda'), array[tests.day(22)], 3);
reset role;

-- What the Planner sees, and lowering the limit under what's taken.
select tests.as('a');
set local role authenticated;
select tests.ok((select e -> 'party' from jsonb_array_elements(public.crew_roster('a0000000-0000-4000-8000-000000000001')) e where e ->> 'name' = 'Linda') = '3', 'CREW-05 Who gets the number');
select tests.ok(public.crew_counts() ->> 'a0000000-0000-4000-8000-000000000001' = '4', 'CREW-04 the card counts people');
reset role;
update public.ventures set max_opt_ins = 2 where title = 'Cabin';
select tests.ok(public.submit_availability(tests.get('linda'), array[tests.day(22)], 3) ->> 'outcome' = 'updated', 'CREW-04 a lower limit never takes a spot away');
select tests.ok(public.submit_availability(tests.get('linda'), array[tests.day(22)], 4) ->> 'outcome' = 'crowded', 'CREW-04 but the number can''t grow past it');

-- RSVPs.
select tests.as(null);
set local role anon;
insert into tests.saved select 'fay', tests.rsvp('Fay', 3) ->> 'token';
select tests.ok(tests.taken('Dawn') = 3, 'DATE-04 an RSVP for three takes three spots');
select tests.ok(tests.rsvp('Gus', 3) = '{"outcome": "crowded", "room": 2}', 'DATE-04 an RSVP past the spots left joins nobody');
select public.submit_rsvp(tests.get('fay'), 'out', 3);
select tests.ok(public.my_response(tests.get('fay')) @> '{"party": 1, "rsvp": "out"}', 'DATE-04 Can''t make it holds one spot');
insert into tests.saved select 'gus', tests.rsvp('Gus', 3) ->> 'token';
select tests.ok(public.submit_rsvp(tests.get('fay'), 'in', 3) = '{"outcome": "crowded", "room": 2}'
  and public.my_response(tests.get('fay')) @> '{"rsvp": "out"}', 'DATE-04 coming back with three needs three spots');
select public.submit_rsvp(tests.get('fay'), 'in', 2);
select tests.ok(tests.taken('Dawn') = 5, 'DATE-04 coming back with two fits');
reset role;

-- A held spot is one spot. Its owner can bring more only if more are free.
select tests.as('c');
set local role authenticated;
select tests.ok(public.ask_for_spot(tests.get('Dawn')) ->> 'outcome' = 'asked', 'CREW-04 a full Venture can still be asked');
reset role;
select tests.as('a');
set local role authenticated;
select tests.ok((select public.make_room((public.crew_spot_requests('a0000000-0000-4000-8000-000000000002') -> 'requests' -> 0 ->> 'id')::uuid)) @> '{"outcome": "made", "limit": 6}', 'CREW-05 Make room adds one spot');
reset role;
select tests.as('c');
set local role authenticated;
select tests.ok(tests.rsvp('Cora', 2) = '{"outcome": "crowded", "room": 1}', 'CREW-04 a held spot is for one');
select tests.ok(tests.rsvp('Cora', 1) ->> 'outcome' = 'joined', 'CREW-04 and is theirs to take');
select tests.ok(public.invitation(tests.get('Dawn')) -> 'mine' @> '{"party": 1, "room": 1}', 'CREW-04 their own room counts the spot they hold');
reset role;

-- Gus and his two miss RSVP by after a date change, then come back together.
update public.memberships set rsvp = null where display_name = 'Gus';
update public.ventures set rsvp_by = tests.day(-1) where title = 'Dawn';
select tests.ok(tests.taken('Dawn') = 3, 'CREW-08 missing RSVP by frees every spot the answer held');
update public.ventures set max_opt_ins = 5 where title = 'Dawn';
select tests.as('a');
set local role authenticated;
select tests.ok(public.let_back_in((select id from public.memberships where display_name = 'Gus')) = '{"outcome": "full", "limit": 5}', 'CREW-08 Let back in needs room for everyone the answer covered');
reset role;
update public.ventures set max_opt_ins = 6 where title = 'Dawn';
select tests.as('a');
set local role authenticated;
select tests.ok(public.let_back_in((select id from public.memberships where display_name = 'Gus')) ->> 'outcome' = 'let_in', 'CREW-08 and brings them all back');
reset role;
select tests.ok(tests.taken('Dawn') = 6, 'CREW-08 with every spot they held');

-- The same through Ask to come back.
update public.memberships set rsvp = null, let_back_in_at = null, account_id = '00000000-0000-4000-8000-00000000000d' where display_name = 'Gus';
select tests.as('d');
set local role authenticated;
select tests.ok(public.ask_for_spot(tests.get('Dawn')) ->> 'outcome' = 'asked', 'CREW-08 someone who missed it can ask to come back');
reset role;
update public.ventures set max_opt_ins = 4 where title = 'Dawn';
select tests.as('a');
set local role authenticated;
select tests.ok(public.make_room((public.crew_spot_requests('a0000000-0000-4000-8000-000000000002') -> 'requests' -> 0 ->> 'id')::uuid) @> '{"outcome": "made", "limit": 6}', 'CREW-08 Make room raises the limit for all three');
reset role;

select tests.ok(not has_function_privilege('anon', 'public.party_room(public.ventures, uuid, uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.party_wanted(uuid, integer, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.spots_taken(public.ventures)', 'execute'), 'CREW-04 the counting itself is closed to clients');
rollback;
