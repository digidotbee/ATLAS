-- M4 part 4 tests: a missed RSVP by, Didn't respond and Let back in (CREW-08, DATE-04, D7).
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
  ('00000000-0000-4000-8000-00000000000c', 'cora@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez');

-- 1: a date decision for three, to be locked. 2: a fixed date for two.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data,
    schedule_start_date, schedule_end_date, rsvp_by)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles',
      'decision', 'voting', now(), 3, now() + interval '3 days', '{}', null, null, null),
    ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Holiday dinner', 'America/Los_Angeles',
      'fixed', 'planning', now(), 2, null, '{}', current_date + 30, current_date + 30, now() + interval '7 days');
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '90000000%';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  values ('90000000-0000-4000-8000-000000000001', (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34);

create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.member(who text) returns uuid
language sql security definer as $$ select id from public.memberships where display_name = who and venture_id::text like '90000000%'; $$;
create function tests.entry(n integer, who text) returns jsonb
language sql as $$
  select e from jsonb_array_elements(public.crew_roster(('90000000-0000-4000-8000-00000000000' || n)::uuid)) e where e ->> 'name' = who;
$$;
create function tests.spots(n integer) returns integer
language sql as $$ select (public.crew_counts() ->> ('90000000-0000-4000-8000-00000000000' || n))::integer; $$;
grant execute on all functions in schema tests to anon, authenticated;

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare
  who text;
begin
  foreach who in array array['Linda', 'Ben'] loop
    insert into tests.saved values (who, public.join_venture(tests.val('v1'), who, array[current_date + 31], gen_random_uuid()) ->> 'token');
  end loop;
  insert into tests.saved values ('Noor', public.rsvp_venture(tests.val('v2'), 'Noor', 'in', '91000000-0000-4000-8000-000000000001') ->> 'token');
end;
$$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select public.join_venture(tests.val('v1'), 'Cora', array[current_date + 32], gen_random_uuid());

-- Locked, Ben answers, then RSVP by passes with Linda and Cora still quiet.
reset role;
update public.ventures set status = 'planning', schedule_start_date = current_date + 30, schedule_end_date = current_date + 32,
    rsvp_by = now() + interval '7 days' where id = '90000000-0000-4000-8000-000000000001';
select tests.ok(public.submit_rsvp(tests.val('Ben'), 'in') ->> 'outcome' = 'updated'
    and public.my_response(tests.val('Linda')) ->> 'status' = 'active'
    and (public.my_response(tests.val('Linda')) ->> 'rsvp_open')::boolean,
  'CREW-08 until RSVP by, someone who hasn''t answered is still in the Crew');
update public.ventures set rsvp_by = now() - interval '1 minute' where id = '90000000-0000-4000-8000-000000000001';

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok(public.my_response(tests.val('Linda')) ->> 'status' = 'lapsed'
    and jsonb_array_length(public.my_response(tests.val('Linda')) -> 'days') = 1,
  'CREW-08 once RSVP by passes, someone who never answered has lapsed, with their days kept');
select tests.ok(public.my_response(tests.val('Ben')) ->> 'status' = 'active' and public.my_response(tests.val('Ben')) ->> 'rsvp' = 'in',
  'CREW-08 someone who answered keeps their entry');
select tests.ok(public.submit_rsvp(tests.val('Linda'), 'in') ->> 'outcome' = 'lapsed'
    and public.submit_rsvp(tests.val('Ben'), 'out') ->> 'outcome' = 'closed',
  'CREW-08 the server takes no RSVP after the deadline');
select tests.fails($sql$select public.let_back_in(tests.member('Linda'))$sql$, '42501', 'CREW-08 a guest can''t let themselves back in');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select tests.ok((public.invitation(tests.val('v1')) ->> 'lapsed')::boolean and public.invitation(tests.val('v1')) -> 'mine' = 'null',
  'CREW-08 the invitation tells an account that missed RSVP by');
select tests.ok(public.rsvp_venture(tests.val('v1'), 'Cora', 'in', gen_random_uuid()) ->> 'outcome' = 'lapsed',
  'CREW-08 an account that lapsed can''t answer from the group link');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select tests.fails($sql$select public.let_back_in(tests.member('Linda'))$sql$, '42501', 'CREW-08 another Planner can''t let someone back in');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.ok((tests.entry(1, 'Linda') ->> 'lapsed')::boolean and (tests.entry(1, 'Cora') ->> 'lapsed')::boolean
    and not (tests.entry(1, 'Ben') ->> 'lapsed')::boolean and tests.spots(1) = 1,
  'CREW-08 the Planner sees who didn''t respond, and their spots open');
-- A read in the same statement wouldn't see the write, so each write is its own statement.
select tests.ok(public.let_back_in(tests.member('Linda')) ->> 'outcome' = 'let_in', 'CREW-08 the Planner can let someone back in');
select tests.ok(public.let_back_in(tests.member('Linda')) ->> 'outcome' = 'let_in', 'CREW-08 a second tap says the same');
select tests.ok(tests.spots(1) = 2
    and not (tests.entry(1, 'Linda') ->> 'lapsed')::boolean and (tests.entry(1, 'Linda') ->> 'let_back_in')::boolean
    and jsonb_array_length(tests.entry(1, 'Linda') -> 'days') = 1,
  'CREW-08 Let back in takes a spot once, with the earlier answers, however often it''s tapped');
select public.let_back_in(tests.member('Cora'));
select tests.ok((public.invitation(tests.val('v1')) ->> 'rsvp_open')::boolean is false, 'CREW-08 Let back in reopens RSVPs for no one else');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select tests.ok((public.invitation(tests.val('v1')) -> 'mine' ->> 'rsvp_open')::boolean
    and public.rsvp_venture(tests.val('v1'), 'Cora', 'out', gen_random_uuid()) ->> 'outcome' = 'updated',
  'CREW-08 an account that was let back in can RSVP from the group link');
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok((public.my_response(tests.val('Linda')) ->> 'rsvp_open')::boolean
    and public.submit_rsvp(tests.val('Linda'), 'in') ->> 'outcome' = 'updated',
  'CREW-08 someone let back in RSVPs with the private link they already had');
select tests.ok(public.my_response(tests.val('Linda')) ->> 'rsvp' = 'in', 'CREW-08 that RSVP is saved');

-- D7: a new date asks everyone in the Crew again, but whoever missed the old deadline stays out.
reset role;
update public.memberships set rsvp = null, let_back_in_at = null where id = tests.member('Linda');
update public.ventures set schedule_start_date = current_date + 40, schedule_end_date = current_date + 42,
    rsvp_by = now() + interval '7 days' where id = '90000000-0000-4000-8000-000000000001';
select tests.ok((select status = 'lapsed' from public.memberships where id = tests.member('Linda'))
    and (select bool_and(status = 'active' and rsvp is null and let_back_in_at is null) from public.memberships where id in (tests.member('Ben'), tests.member('Cora'))),
  'CREW-08 / DATE-03 after Change the date, a lapsed member stays lapsed and the rest are asked again');
select tests.ok(public.my_response(tests.val('Linda')) ->> 'status' = 'lapsed', 'CREW-08 / DATE-03 a new RSVP by lets no one back in by itself');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.ok(public.let_back_in(tests.member('Linda')) ->> 'outcome' = 'let_in', 'CREW-08 Let back in works before a new RSVP by too');
select tests.ok(not (tests.entry(1, 'Linda') ->> 'lapsed')::boolean and not (tests.entry(1, 'Linda') ->> 'let_back_in')::boolean,
  'CREW-08 let back in before the new RSVP by, they answer by it like everyone else');

-- The Venture starts and Linda still hasn't answered.
reset role;
update public.memberships set let_back_in_at = now() where id = tests.member('Linda');
alter table public.ventures disable trigger user;
update public.ventures set schedule_start_date = current_date - 2, rsvp_by = now() - interval '5 days' where id = '90000000-0000-4000-8000-000000000001';
alter table public.ventures enable trigger user;
set local role authenticated;
select tests.ok((tests.entry(1, 'Linda') ->> 'lapsed')::boolean and public.let_back_in(tests.member('Linda')) ->> 'outcome' = 'started',
  'CREW-08 once the Venture starts, no one can be let back in');

-- A fixed date changes, Noor misses the new RSVP by, the date moves again, and new people take both spots.
reset role;
update public.ventures set schedule_start_date = current_date + 31, schedule_end_date = current_date + 31 where id = '90000000-0000-4000-8000-000000000002';
update public.ventures set rsvp_by = now() - interval '1 minute' where id = '90000000-0000-4000-8000-000000000002';
update public.ventures set schedule_start_date = current_date + 45, schedule_end_date = current_date + 45, rsvp_by = now() + interval '7 days'
  where id = '90000000-0000-4000-8000-000000000002';
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok(public.rsvp_venture(tests.val('v2'), 'Noor', 'in', '91000000-0000-4000-8000-000000000001') ->> 'outcome' = 'lapsed',
  'CREW-08 a lapsed member''s own page can''t join again while new people can');
select tests.ok(public.rsvp_venture(tests.val('v2'), 'Ola', 'in', gen_random_uuid()) ->> 'outcome' = 'joined'
    and public.rsvp_venture(tests.val('v2'), 'Pat', 'in', gen_random_uuid()) ->> 'outcome' = 'joined'
    and public.rsvp_venture(tests.val('v2'), 'Quinn', 'in', gen_random_uuid()) ->> 'outcome' = 'full',
  'CREW-08 / CREW-04 the open spot goes to someone new, up to Max crew opt-ins');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.ok(public.let_back_in(tests.member('Noor')) = '{"outcome": "full", "limit": 2}'::jsonb and tests.spots(2) = 2,
  'CREW-08 Let back in never goes over Max crew opt-ins');
select public.remove_from_crew(tests.member('Ola'));
select tests.ok(public.let_back_in(tests.member('Noor')) ->> 'outcome' = 'let_in', 'CREW-08 with a spot open again, Let back in works');
select tests.fails($sql$select public.let_back_in(tests.member('Ola'))$sql$, '22023', 'CREW-05 Let back in doesn''t undo Remove from Crew');

-- A date with no start time takes RSVPs until the end of its first day (PRD v0.64), so nobody lapses at midnight.
reset role;
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, planning_data, schedule_start_date, schedule_end_date)
  values ('90000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'Today', 'UTC', 'fixed', 'planning', now(), 3, '{}',
    (now() at time zone 'UTC')::date, (now() at time zone 'UTC')::date);
insert into public.memberships (venture_id, display_name, request_key) values ('90000000-0000-4000-8000-000000000003', 'Rui', gen_random_uuid());
select tests.ok((select not public.member_lapsed(m, v) and public.member_rsvp_closes(m, v) = public.rsvp_latest(v.schedule_start_date, null, 'UTC')
    from public.memberships m join public.ventures v on v.id = m.venture_id where m.id = tests.member('Rui')),
  'CREW-08 on a first day with no start time, nobody lapses until the day ends');
update public.ventures set rsvp_by = now() - interval '1 minute' where id = '90000000-0000-4000-8000-000000000003';
set local role authenticated;
select tests.ok(public.let_back_in(tests.member('Rui')) ->> 'outcome' = 'let_in', 'CREW-08 Let back in works through that day');
reset role;
select tests.ok((select public.member_rsvp_open(m, v) from public.memberships m join public.ventures v on v.id = m.venture_id where m.id = tests.member('Rui')),
  'CREW-08 and they can RSVP until it ends');

rollback;
