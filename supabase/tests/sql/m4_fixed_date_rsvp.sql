-- M4 part 1 tests: RSVPs on a fixed date from the group link (DATE-04, CREW-04).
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
grant execute on all functions in schema tests to anon, authenticated;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'crew-c@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez');

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

-- A fixed-date dinner with room for three, RSVP by two days before; one already past RSVP by;
-- one shared before RSVP by existed; and a date decision that the Planner later locks.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins,
    schedule_start_date, schedule_end_date, schedule_start_time, rsvp_by, destination, brief_notes, planning_data) values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Holiday dinner', 'America/Los_Angeles',
    'fixed', 'planning', now(), 3, current_date + 10, current_date + 10, '19:00', now() + interval '8 days',
    '12 Pine Road', 'Bring boots', '{"secret": true}'),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Too late', 'America/Los_Angeles',
    'fixed', 'planning', now(), 3, current_date + 10, current_date + 10, null, now() - interval '1 hour',
    '', '', '{}'),
  ('60000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-00000000000a', 'Tonight', 'America/Los_Angeles',
    'fixed', 'planning', now(), 3, (now() at time zone 'America/Los_Angeles')::date, (now() at time zone 'America/Los_Angeles')::date, null,
    ((now() at time zone 'America/Los_Angeles')::date + time '23:59') at time zone 'America/Los_Angeles', '', '', '{}'),
  ('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'Shared early', 'America/Los_Angeles',
    'fixed', 'planning', now(), 3, '2027-01-22', '2027-01-24', null, null, '', '', '{}');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by)
  values ('60000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-00000000000a', 'Somewhere in June', 'UTC',
    'decision', 'voting', now(), 5, now() + interval '3 days');
insert into tests.saved select 'dinner', group_token from public.ventures where id = '60000000-0000-4000-8000-000000000001';
insert into tests.saved select 'late', group_token from public.ventures where id = '60000000-0000-4000-8000-000000000002';
insert into tests.saved select 'early', group_token from public.ventures where id = '60000000-0000-4000-8000-000000000003';
insert into tests.saved select 'today', group_token from public.ventures where id = '60000000-0000-4000-8000-000000000005';
insert into tests.saved select 'june', group_token from public.ventures where id = '60000000-0000-4000-8000-000000000004';

set local role anon;
select set_config('request.jwt.claims', '', true);

do $$
declare
  dinner text := (select value from tests.saved where name = 'dinner');
  card jsonb := public.invitation(dinner);
  r jsonb;
  key uuid := gen_random_uuid();
begin
  perform tests.ok(card ->> 'state' = 'open' and (card ->> 'rsvp_open')::boolean
      and card -> 'dated' ->> 'start' = (current_date + 10)::text and card -> 'dated' ->> 'end' = (current_date + 10)::text
      and card ->> 'rsvp_by' is not null,
    'DATE-04 a fixed-date invitation is open and carries its date and RSVP by');
  perform tests.ok(not (card::text ~ 'Pine|boots|secret|Lopez|planner-a'),
    'DATE-04 the fixed-date invitation carries no address, brief, planning data, surname or email');
  perform tests.ok(public.join_venture(dinner, 'Ana', '{}', gen_random_uuid()) ->> 'outcome' = 'closed',
    'DATE-04 a fixed date takes no availability answer');

  r := public.rsvp_venture(dinner, ' Linda ', 'in', key);
  insert into tests.saved values ('linda', r ->> 'token');
  perform tests.ok(r ->> 'outcome' = 'joined' and r ->> 'token' is not null,
    'CREW-04 a first RSVP joins the Crew and returns a private response token');
  perform tests.ok(public.rsvp_venture(dinner, 'Linda', 'in', key) ->> 'membership_id' = r ->> 'membership_id',
    'CREW-04 a repeated RSVP from the same page returns the same member');
  perform tests.ok(public.my_response((select value from tests.saved where name = 'linda')) ->> 'rsvp' = 'in'
      and public.my_response((select value from tests.saved where name = 'linda')) ->> 'name' = 'Linda',
    'DATE-04 the private token restores the member''s name and RSVP');
  r := public.submit_rsvp((select value from tests.saved where name = 'linda'), 'out');
  perform tests.ok(r ->> 'outcome' = 'updated'
      and public.my_response((select value from tests.saved where name = 'linda')) ->> 'rsvp' = 'out',
    'DATE-04 a member can change their RSVP before RSVP by');

  r := public.rsvp_venture(dinner, 'Ben', 'out', gen_random_uuid());
  insert into tests.saved values ('ben', r ->> 'token');
  perform tests.ok(r ->> 'outcome' = 'joined', 'CREW-04 Can''t make it is an answer too and joins');
  perform tests.fails(format($sql$select public.rsvp_venture(%L, 'Cora', 'maybe', gen_random_uuid())$sql$, dinner),
    '22023', 'DATE-04 an RSVP is only Count me in or Can''t make it');
  perform tests.fails(format($sql$select public.rsvp_venture(%L, '  ', 'in', gen_random_uuid())$sql$, dinner),
    '22023', 'CREW-04 an RSVP needs a name');
  perform tests.fails($sql$select public.rsvp_venture('nope', 'Cora', 'in', gen_random_uuid())$sql$,
    'P0002', 'DATE-04 an unknown link takes no RSVP');
  perform tests.fails($sql$select public.submit_rsvp('0000', 'in')$sql$,
    'P0002', 'DATE-04 a wrong private token changes nothing');
end;
$$;

-- Signed in: the account's RSVP joins, then the same account's next RSVP updates its entry.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$
declare
  dinner text := (select value from tests.saved where name = 'dinner');
  r jsonb;
begin
  perform tests.ok(public.rsvp_venture(dinner, 'Cora', 'in', gen_random_uuid()) ->> 'outcome' = 'joined',
    'CREW-04 a signed-in RSVP joins');
  r := public.rsvp_venture(dinner, 'Cora', 'out', gen_random_uuid());
  perform tests.ok(r ->> 'outcome' = 'updated' and public.invitation(dinner) -> 'mine' ->> 'rsvp' = 'out',
    'DATE-04 the account''s next RSVP updates its own entry, and the invitation reopens it');
  perform tests.ok(public.invitation(dinner) ->> 'state' = 'full',
    'CREW-04 three RSVPs fill three spots, Can''t make it included');
end;
$$;

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare
  dinner text := (select value from tests.saved where name = 'dinner');
begin
  perform tests.ok(public.rsvp_venture(dinner, 'Dee', 'in', gen_random_uuid()) ->> 'outcome' = 'full',
    'CREW-04 a full fixed date takes no new RSVP');
  perform tests.ok(public.submit_rsvp((select value from tests.saved where name = 'ben'), 'in') ->> 'outcome' = 'updated',
    'DATE-04 members can still change their RSVP when the Venture is full');
  perform tests.ok(public.invitation((select value from tests.saved where name = 'late')) ->> 'state' = 'closed'
      and not (public.invitation((select value from tests.saved where name = 'late')) ->> 'rsvp_open')::boolean,
    'DATE-04 past RSVP by, the invitation is closed');
  perform tests.ok(public.rsvp_venture((select value from tests.saved where name = 'late'), 'Dee', 'in', gen_random_uuid()) ->> 'outcome' = 'closed',
    'DATE-04 past RSVP by, the server refuses an RSVP');
  perform tests.ok(public.rsvp_venture((select value from tests.saved where name = 'today'), 'Eve', 'in', gen_random_uuid()) ->> 'outcome' = 'joined',
    'DATE-04 a Venture today with no start time still takes RSVPs');
  perform tests.ok(
    (public.invitation((select value from tests.saved where name = 'early')) ->> 'rsvp_by')::timestamptz
      = timestamptz '2027-01-22 23:59 America/Los_Angeles',
    'DATE-04 without RSVP by or a start time, RSVPs close as the first day ends');
end;
$$;

-- The Planner's Crew list carries each RSVP; no one reads memberships directly.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare
  roster jsonb := public.crew_roster('60000000-0000-4000-8000-000000000001');
begin
  perform tests.ok(jsonb_array_length(roster) = 3
      and (select count(*) from jsonb_array_elements(roster) e where e ->> 'rsvp' = 'in') = 1
      and (select count(*) from jsonb_array_elements(roster) e where e ->> 'rsvp' = 'out') = 2,
    'DATE-04 the Planner sees who is going and who can''t make it');
end;
$$;
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.fails($sql$select rsvp from public.memberships$sql$, '42501', 'DATE-04 a guest can''t read RSVPs directly');

-- After the RSVP deadline passes, a member's change is refused.
reset role;
update public.ventures set rsvp_by = now() - interval '1 minute' where id = '60000000-0000-4000-8000-000000000001';
set local role anon;
select tests.ok(public.submit_rsvp((select value from tests.saved where name = 'ben'), 'out') ->> 'outcome' = 'closed',
  'DATE-04 past RSVP by, a member''s change is refused');

-- A date decision: a voter can RSVP once the date is locked; a newcomer can't join after the lock.
do $$
declare
  r jsonb := public.join_venture((select value from tests.saved where name = 'june'), 'Ivy', '{}', gen_random_uuid());
begin
  insert into tests.saved values ('ivy', r ->> 'token');
end;
$$;
reset role;
update public.ventures set status = 'planning', schedule_start_date = current_date + 30, schedule_end_date = current_date + 32,
    rsvp_by = now() + interval '7 days'
  where id = '60000000-0000-4000-8000-000000000004';
set local role anon;
select tests.ok(public.submit_rsvp((select value from tests.saved where name = 'ivy'), 'in') ->> 'outcome' = 'updated',
  'DATE-04 after a lock, someone who answered while voting can RSVP');
select tests.ok(public.rsvp_venture((select value from tests.saved where name = 'june'), 'Jo', 'in', gen_random_uuid()) ->> 'outcome' = 'closed'
    and public.invitation((select value from tests.saved where name = 'june')) ->> 'state' = 'closed',
  'DATE-04 after a lock, a newcomer can''t join');

rollback;
