-- Cancel Venture (CREW-13, D22, PRD v0.93): one save, final, and what everyone sees after.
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
  ('00000000-0000-4000-8000-00000000000b', 'planner-b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'kai@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'linda@example.test');
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya Secretlastname'), ('00000000-0000-4000-8000-00000000000b', 'Pat'),
  ('00000000-0000-4000-8000-00000000000c', 'Kai'), ('00000000-0000-4000-8000-00000000000d', 'Linda');
-- 1 has a date and a photo; 2 is still choosing one; 3 is a Venture that stays live.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, planning_data,
    schedule_start_date, schedule_end_date, rsvp_by, photo_path, photo_position)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Dawn Patrol', 'UTC',
    'fixed', 'planning', now(), 8, '{"notes":"Gate code 1234","candidates":[]}', current_date + 30, current_date + 32, now() + interval '7 days',
    '00000000-0000-4000-8000-00000000000a/90000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.jpg', 40),
    ('90000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'Still on', 'UTC',
    'fixed', 'planning', now(), 8, '{}', current_date + 30, current_date + 32, now() + interval '7 days', null, null);
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, planning_data, opt_in_by)
  values ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Cabin', 'UTC',
    'decision', 'voting', now(), 8, '{}', now() + interval '5 days');
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  values ('90000000-0000-4000-8000-000000000002', 'w', current_date + 40, current_date + 43);
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '90000000%';

create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.as(who text) returns void
language sql as $$ select set_config('request.jwt.claims', case when who is null then ''
  else '{"sub":"00000000-0000-4000-8000-00000000000' || who || '","role":"authenticated"}' end, true); $$;
create function tests.member(who text) returns uuid
language sql security definer as $$ select id from public.memberships where display_name = who; $$;
create function tests.row(n integer) returns public.ventures
language sql security definer as $$ select v from public.ventures v where id = ('90000000-0000-4000-8000-00000000000' || n)::uuid; $$;
create function tests.runs(n integer) returns jsonb
language sql security definer as $$ select coalesce(jsonb_agg(jsonb_build_object('start', start_date, 'end', end_date)), '[]')
  from public.candidate_windows where venture_id = ('90000000-0000-4000-8000-00000000000' || n)::uuid; $$;
-- A save as the app sends it: the whole row, with some of it changed.
create function tests.save(n integer, changes jsonb, made_from uuid[] default null) returns jsonb
language sql as $$ select public.write_venture(to_jsonb(tests.row(n)) || changes, tests.runs(n), false, made_from, gen_random_uuid()); $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A Crew first -------------------------------------------------------------------------------------------
set local role anon;
select tests.as(null);
insert into tests.saved select 'Ben', public.rsvp_venture(tests.val('v1'), 'Ben', 'in', '55555555-0000-4000-8000-000000000001') ->> 'token';
insert into tests.saved select 'Jo', public.join_venture(tests.val('v2'), 'Jo', array[current_date + 41], gen_random_uuid()) ->> 'token';
set local role authenticated;
select tests.as('c');
select public.rsvp_venture(tests.val('v1'), 'Kai', 'in', gen_random_uuid());
select public.ask_to_help(tests.val('v1'));
select tests.as('a');
select public.set_helps_plan(tests.member('Kai'), true);
select tests.as('c');
select public.add_idea(tests.val('v1'), '70000000-0000-4000-8000-000000000001', 0, null, 'Kayak');
select tests.ok(public.crew_plan(tests.val('v1')) is not null and public.crew_ideas(tests.val('v1')) is not null
  and public.invitation_photo(tests.val('v1')) is not null and not public.invitation(tests.val('v1')) ? 'cancelled', 'before: the Crew sees the plan and the photo');

-- Only the Planner, from the version they were looking at ---------------------------------------------------
select tests.as('b');
select tests.fails($$select tests.save(1, '{"cancelled_at":"2020-01-01T00:00:00Z"}')$$, 'P0002', 'CREW-13 only the Planner cancels');
select tests.as('a');
select tests.ok((tests.save(1, '{"cancelled_at":"2020-01-01T00:00:00Z"}', array[gen_random_uuid()]) ->> 'outdated')::boolean
  and (tests.row(1)).cancelled_at is null, 'CREW-13 a stale screen can''t cancel');
select tests.save(1, '{"title":"Dawn Patrol!"}');
select tests.save(1, '{"title":"Dawn Patrol"}');
select tests.ok((tests.row(1)).cancelled_at is null, 'an ordinary save cancels nothing');
select tests.save(n, '{"cancelled_at":"2020-01-01T00:00:00Z","planning_data":{"notes":"Gate code 1234","candidates":[],"unsharedChange":{"kind":"cancelled"}}}')
  from generate_series(1, 2) n;
select tests.ok((tests.row(1)).cancelled_at = now() and (tests.row(2)).cancelled_at = now(), 'CREW-13 the server says when');

-- Final and read-only ---------------------------------------------------------------------------------------
select tests.save(1, '{"cancelled_at":null,"title":"Back on","max_opt_ins":99,"photo_path":null,"schedule_start_date":"2099-01-01","schedule_end_date":null,"planning_data":{"notes":"changed"}}');
select tests.ok(v.cancelled_at is not null and v.title = 'Dawn Patrol' and v.max_opt_ins = 8 and v.photo_path is not null and v.schedule_start_date = current_date + 30
  and v.planning_data = '{"notes":"Gate code 1234","candidates":[]}', 'CREW-13 it''s final, nothing else changes, and having told the Crew is kept') from tests.row(1) v;
update public.ventures set cancelled_at = null, title = 'Back on' where id = '90000000-0000-4000-8000-000000000001';
select tests.ok(v.cancelled_at is not null and v.title = 'Dawn Patrol', 'CREW-13 nor by writing the table directly') from tests.row(1) v;
select tests.fails($$select public.set_proposed_dates('90000000-0000-4000-8000-000000000002', '[{"start":"2099-01-01","end":"2099-01-02"}]')$$, '55000', 'CREW-13 no new proposed dates');
select tests.fails($$select public.set_helps_plan(tests.member('Kai'), false)$$, '55000', 'CREW-13 the Crew can''t change either');
select tests.ok(public.my_notices() -> 'asked' = '[]', 'CREW-13 nothing asks the Planner to act');

-- What the links say ------------------------------------------------------------------------------------------
select tests.ok(i - 'venture_id' = jsonb_build_object('cancelled', true, 'title', 'Dawn Patrol', 'planner', 'Maya', 'time_zone', 'UTC', 'state', 'closed',
    'runs', '[]'::jsonb, 'dated', jsonb_build_object('start', current_date + 30, 'end', current_date + 32)) and i ->> 'venture_id' is not null,
  'CREW-13 the Planner''s own link still opens their Plan Board') from public.invitation(tests.val('v1')) i;
select tests.as('c');
select tests.ok(public.invitation(tests.val('v1')) ->> 'cancelled' = 'true' and public.invitation(tests.val('v1')) ->> 'venture_id' is null
  and public.invitation(tests.val('v1'))::text not like '%Secretlastname%' and not public.invitation(tests.val('v1')) ? 'mine', 'CREW-13 the Crew learns what, when and who');
select tests.ok(public.crew_plan(tests.val('v1')) is null and public.crew_ideas(tests.val('v1')) is null, 'CREW-13 and no plan or ideas');
select tests.fails($$select public.add_idea(tests.val('v1'), gen_random_uuid(), 0, null, 'More')$$, '42501', 'CREW-13 no new ideas');
select tests.fails($$select public.ask_to_help(tests.val('v1'))$$, '42501', 'CREW-13 no asking to help');
select tests.ok(public.rsvp_venture(tests.val('v1'), 'Kai', 'out', gen_random_uuid()) ->> 'outcome' = 'closed', 'CREW-13 no changed RSVP');
select tests.as('d');
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'closed' and public.ask_for_spot(tests.val('v2')) ->> 'outcome' = 'closed', 'CREW-13 no asking for a spot');
select tests.ok(public.my_notices() -> 'let_in' = '[]', 'CREW-13 nobody is told they''re in');

set local role anon;
select tests.as(null);
select tests.ok(public.invitation(tests.val('v2')) -> 'runs' = jsonb_build_array(jsonb_build_object('start', current_date + 40, 'end', current_date + 43))
  and public.invitation(tests.val('v2')) -> 'dated' = 'null', 'CREW-13 an open date says which dates it had');
select tests.ok(public.rsvp_venture(tests.val('v1'), 'New', 'in', gen_random_uuid()) ->> 'outcome' = 'closed', 'CREW-13 nobody new joins');
select tests.fails($$select public.join_venture(tests.val('v2'), 'New', array[current_date + 41], gen_random_uuid())$$, '55000', 'CREW-13 nor while the date was open');
select tests.fails($$select public.submit_availability(tests.val('Jo'), array[current_date + 42])$$, '55000', 'CREW-13 no changed days');
select tests.ok(public.crew_plan(tests.val('v1'), tests.val('Ben')) is null, 'CREW-13 a private link opens no plan');
select tests.ok(p ->> 'cancelled' = 'true' and p ->> 'photo' is null and p ->> 'deadline' is null and p -> 'dated' = 'null' and p -> 'runs' = '[]' and p ->> 'title' = 'Dawn Patrol',
  'CREW-13 the chat picture has no dates and no photo') from public.invite_preview(tests.val('v1')) p;
select tests.ok(public.invitation_photo(tests.val('v1')) is null, 'CREW-13 the photo no longer shows');
select tests.ok(public.rsvp_venture(tests.val('v3'), 'New', 'in', gen_random_uuid()) ->> 'outcome' = 'joined', 'a live Venture is unchanged');

-- Deleting accounts and Ventures still works --------------------------------------------------------------------
reset role;
select public.erase_account('00000000-0000-4000-8000-00000000000c');
delete from auth.users where id = '00000000-0000-4000-8000-00000000000c';
select tests.ok(not exists (select 1 from public.memberships where display_name = 'Kai') and (tests.row(1)).cancelled_at is not null,
  'CREW-14 an account in a cancelled Venture''s Crew can be deleted, and its name goes with it');
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select tests.ok(not exists (select 1 from public.ventures where id::text like '90000000%'), 'and so can its Planner''s');

rollback;
