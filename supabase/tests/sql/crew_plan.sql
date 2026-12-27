-- The Crew's plan and keeping a guest's answer (CREW-01, D6, PRD v0.87).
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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'cora@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'linda@example.test'),
  ('00000000-0000-4000-8000-00000000000e', 'omar@example.test');
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez'), ('00000000-0000-4000-8000-00000000000c', 'Cora Bell'),
  ('00000000-0000-4000-8000-00000000000d', 'Linda'), ('00000000-0000-4000-8000-00000000000e', 'Omar');

-- 1: a fixed three-day date with a plan. 2: proposed dates, nothing planned, a note kept private.
insert into public.ventures (id, planner_id, title, destination, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by,
    schedule_start_date, schedule_end_date, rsvp_by, budget_amount, planning_data)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Dawn Patrol', '9 Secret Road', 'America/Los_Angeles',
      'fixed', 'planning', now(), 8, null, current_date + 30, current_date + 32, now() + interval '7 days', 900, $j${
      "briefShared": true, "answers": {"purpose": " Slow mornings ", "avoid": "Shellfish", "kids": "SECRET"}, "notes": "Bring layers",
      "dayNotes": {"0": "SECRET"},
      "decisions": [
        {"id": "d1", "category": "activities", "day": 1, "title": "SECRET question", "mode": "question"},
        {"id": "d2", "category": "food", "day": 1, "title": "Breakfast", "mode": "direct"},
        {"id": "d3", "category": "lodging", "day": null, "title": "Stay", "mode": "direct"},
        {"id": "d4", "category": "flights", "day": 0, "title": "Flights", "mode": "direct"},
        {"id": "d5", "category": "transport", "day": 0, "title": "How do we get there?", "mode": "question", "boardQuestion": true},
        {"id": "d6", "category": "food", "day": 2, "title": "Dinner", "mode": "direct"},
        {"id": "d7", "category": "food", "day": 9, "title": "Moved", "mode": "direct"}],
      "candidates": [
        {"id": "c1", "decisionId": "d1", "category": "activities", "day": 0, "name": "Shave ice", "time": "13:00", "location": "Haleiwa", "placeKind": "public", "status": "selected", "url": "https://SECRET.test", "notes": "SECRET", "price": 77},
        {"id": "c2", "decisionId": "d1", "category": "activities", "day": 1, "name": "SECRET idea", "status": "considering"},
        {"id": "c3", "decisionId": "d2", "category": "food", "day": 1, "name": "Pancakes", "time": "08:30", "location": "SECRET unsaid", "status": "selected"},
        {"id": "c4", "decisionId": "d3", "category": "lodging", "day": null, "name": "Beach house", "location": "SECRET home", "base": "SECRET base", "placeKind": "home", "status": "selected"},
        {"id": "c5", "decisionId": "d4", "category": "flights", "day": 0, "name": "SECRET flight", "status": "selected"},
        {"id": "c6", "decisionId": "d5", "category": "transport", "day": 0, "name": "Carpool", "status": "selected"},
        {"id": "c7", "category": "food", "day": 2, "name": "Tacos", "status": "selected"},
        {"id": "c8", "decisionId": "d7", "category": "food", "day": 9, "name": "SECRET later", "status": "selected"}],
      "gear": [{"id": "g1", "name": "Cooler", "quantity": 2, "kind": "shared", "revision": 0, "claims": [{"memberId": "SECRET", "count": 1}]}]}$j$),
    ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', '', 'America/Los_Angeles',
      'decision', 'voting', now(), 8, now() + interval '3 days', null, null, null, null,
      '{"briefShared": false, "answers": {"purpose": "SECRET"}, "notes": "SECRET", "candidates": [{"id": "x", "category": "food", "day": 1, "name": "Chili", "status": "selected"}]}');
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '90000000%';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select id, (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34
  from public.ventures where id = '90000000-0000-4000-8000-000000000002';
create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.as(who text) returns void
language sql as $$ select set_config('request.jwt.claims', case when who is null then ''
  else '{"sub":"00000000-0000-4000-8000-00000000000' || who || '","role":"authenticated"}' end, true); $$;
create function tests.account_of(who text) returns uuid
language sql security definer as $$ select account_id from public.memberships where display_name = who; $$;
grant execute on all functions in schema tests to anon, authenticated;

-- Who can read it ------------------------------------------------------------------------------------
set local role anon;
select tests.as(null);
insert into tests.saved select who, public.rsvp_venture(tests.val('v1'), who, answer, gen_random_uuid()) ->> 'token'
  from (values ('Linda', 'in'), ('Ben', 'in'), ('Out', 'out')) a (who, answer);
insert into tests.saved select 'Voter', public.join_venture(tests.val('v2'), 'Voter', array[current_date + 31], gen_random_uuid()) ->> 'token';
select tests.ok(public.crew_plan(tests.val('v1')) is null and public.crew_plan(tests.val('v1'), 'nope') is null, 'D6 the group link alone doesn''t open the plan');
select tests.ok(public.crew_plan(tests.val('v1'), tests.val('Out')) is null, 'D6 nor does Can''t make it');
select tests.ok(public.crew_plan(tests.val('v1'), tests.val('Voter')) is null, 'D6 nor an answer to another Venture');
select tests.ok(public.crew_plan('nope', tests.val('Linda')) is null, 'D6 nor an unknown link');

-- What it holds ------------------------------------------------------------------------------------
select tests.ok(p -> 'items' = '[
    {"name": "Beach house", "home": true},
    {"day": 0, "name": "Carpool"},
    {"day": 1, "name": "Pancakes", "time": "08:30"},
    {"day": 1, "name": "Shave ice", "time": "13:00", "place": "Haleiwa"},
    {"day": 2, "name": "Tacos"}]'::jsonb, 'D6 someone who is in sees what is decided, in order, with only public places')
  from public.crew_plan(tests.val('v1'), tests.val('Linda')) p;
select tests.ok(p -> 'bring' = '[{"name": "Cooler", "quantity": 2}]' and p ->> 'feel' = 'Slow mornings' and p ->> 'avoid' = 'Shellfish' and p ->> 'notes' = 'Bring layers',
  'BOARD-08 with what to bring and the shared note') from public.crew_plan(tests.val('v1'), tests.val('Linda')) p;
select tests.ok(p::text not like '%SECRET%' and p::text not like '%77%' and p::text not like '%900%',
  'D6 and no idea, home, unsaid place, link, item note, private travel, cost or claim') from public.crew_plan(tests.val('v1'), tests.val('Linda')) p;
select tests.ok(p ->> 'feel' = '' and p ->> 'notes' = '' and p -> 'items' = '[{"day": 1, "name": "Chili"}]' and p -> 'bring' = '[]',
  'BOARD-08 a private note stays private while the dates are open') from public.crew_plan(tests.val('v2'), tests.val('Voter')) p;

reset role;
update public.memberships set sees_homes = true where display_name = 'Ben';
set local role anon;
select tests.ok(b #>> '{items,0,place}' = 'SECRET home' and (b #>> '{items,0,home}')::boolean and b::text not like '%unsaid%' and l #>> '{items,0,place}' is null,
  'BOARD-06 only the person the Planner approved sees a home''s address')
  from public.crew_plan(tests.val('v1'), tests.val('Ben')) b, public.crew_plan(tests.val('v1'), tests.val('Linda')) l;

-- Keeping an answer ----------------------------------------------------------------------------------
select tests.fails($$select public.keep_response(tests.val('v1'), tests.val('Linda'))$$, '42501', 'CREW-01 keeping an answer needs an account');
set local role authenticated;
select tests.as('d');
select tests.ok(public.crew_plan(tests.val('v1')) is null, 'D6 an account that hasn''t answered sees no plan');
select tests.ok(public.keep_response(tests.val('v1'), 'nope') ->> 'outcome' = 'gone' and public.keep_response(tests.val('v1'), tests.val('Voter')) ->> 'outcome' = 'gone',
  'CREW-01 only the private link of an answer here can be kept');
select tests.ok(public.keep_response(tests.val('v1'), tests.val('Linda')) ->> 'outcome' = 'kept'
    and public.keep_response(tests.val('v1'), tests.val('Linda')) ->> 'outcome' = 'kept', 'CREW-01 logging in keeps the guest''s answer, once');
select tests.ok(public.invitation(tests.val('v1')) #>> '{mine,rsvp}' = 'in' and public.crew_plan(tests.val('v1')) is not null,
  'CREW-01 and the answer and the plan open on any device');
select tests.ok(public.keep_response(tests.val('v1'), tests.val('Ben')) ->> 'outcome' = 'answered' and tests.account_of('Ben') is null,
  'CREW-01 an account keeps one answer per Venture');
select tests.as('e');
select tests.ok(public.keep_response(tests.val('v1'), tests.val('Linda')) ->> 'outcome' = 'gone'
    and tests.account_of('Linda') = '00000000-0000-4000-8000-00000000000d', 'CREW-01 an answer linked to one account can''t be taken by another');
select tests.as('a');
select tests.ok(public.keep_response(tests.val('v1'), tests.val('Ben')) ->> 'outcome' = 'gone' and tests.account_of('Ben') is null,
  'CREW-01 the Planner can''t take a guest''s answer');

-- Leaving the Crew -----------------------------------------------------------------------------------
select public.remove_from_crew((select id from public.memberships where display_name = 'Ben'));
select tests.ok(public.crew_plan(tests.val('v1'), tests.val('Ben')) is null, 'CREW-05 someone removed no longer sees the plan');

rollback;
