-- M4 part 3 tests: a date locked before anyone answered opens like a fixed date (DATE-03, CREW-04).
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

-- 1: nobody answered. 2: Ana answered. 3: Opt in by passed with no answers.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data)
  select ('82000000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-4000-8000-00000000000a', 'Venture ' || n,
    'America/Los_Angeles', 'decision', 'voting', now(), 2, now() + interval '3 days', '{}'
  from generate_series(1, 3) n;
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '82000000%';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select id, (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34
  from public.ventures where id::text like '82000000%';

create function tests.venture(n integer) returns public.ventures
language sql as $$ select v from public.ventures v where v.id = ('82000000-0000-4000-8000-00000000000' || n)::uuid; $$;
create function tests.lock(n integer) returns void
language sql as $$
  select null::void from (select public.write_venture(to_jsonb(tests.venture(n)) || jsonb_build_object('status', 'planning',
      'schedule_start_date', current_date + 30, 'schedule_end_date', current_date + 32,
      'rsvp_by', (current_date + 7 + time '23:59') at time zone 'America/Los_Angeles'), '[]', false)) saved;
$$;
grant execute on all functions in schema tests to anon, authenticated;

set local role anon;
select set_config('request.jwt.claims', '', true);
select public.join_venture((select value from tests.saved where name = 'v2'), 'Ana', array[current_date + 31], gen_random_uuid());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
update public.ventures set open_after_lock = true where id = '82000000-0000-4000-8000-000000000002';
select tests.ok(not (tests.venture(2)).open_after_lock, 'DATE-03 a client can''t open a Venture itself');
update public.ventures set opt_in_by = now() - interval '1 hour' where id = '82000000-0000-4000-8000-000000000003';
select tests.lock(1);
select tests.lock(2);
select tests.lock(3);
select tests.ok((tests.venture(1)).open_after_lock and (tests.venture(3)).open_after_lock and not (tests.venture(2)).open_after_lock,
  'DATE-03 only a lock nobody had answered stays open to new people');

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare
  v1 text := (select value from tests.saved where name = 'v1');
  r jsonb;
begin
  r := public.invitation(v1);
  perform tests.ok(r ->> 'state' = 'open' and (r ->> 'rsvp_open')::boolean and r -> 'dated' ->> 'start' = (current_date + 30)::text,
    'CREW-04 the group link opens on the locked date, ready to join');
  perform tests.ok(public.invitation((select value from tests.saved where name = 'v3')) ->> 'state' = 'open',
    'DATE-02 a lock after a cutoff nobody met opens too');
  perform tests.ok(public.join_venture(v1, 'Dee', array[current_date + 31], gen_random_uuid()) ->> 'outcome' = 'closed',
    'DATE-03 days from a page left open are not saved');
  perform tests.ok(public.rsvp_venture(v1, 'Dee', 'in', gen_random_uuid()) ->> 'outcome' = 'joined'
      and public.rsvp_venture(v1, 'Eli', 'out', gen_random_uuid()) ->> 'outcome' = 'joined',
    'CREW-04 the first person to join doesn''t close it for the next');
  perform tests.ok(public.rsvp_venture(v1, 'Fay', 'in', gen_random_uuid()) ->> 'outcome' = 'full'
      and public.invitation(v1) ->> 'state' = 'full',
    'CREW-04 Max crew opt-ins still holds');
  perform tests.ok(public.rsvp_venture((select value from tests.saved where name = 'v2'), 'Gus', 'in', gen_random_uuid()) ->> 'outcome' = 'joined',
    'DATE-03 a lock after someone answered takes new people too (PRD v0.89)');
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.lock(1);
select tests.ok((tests.venture(1)).open_after_lock, 'DATE-03 a later save keeps it open');
update public.ventures set rsvp_by = now() - interval '1 minute' where id = '82000000-0000-4000-8000-000000000001';
set local role anon;
select tests.ok(public.invitation((select value from tests.saved where name = 'v1')) ->> 'closed_reason' = 'rsvp',
  'CREW-08 RSVP by closes it like a fixed date');
set local role authenticated;
update public.ventures set status = 'voting', schedule_start_date = null, schedule_end_date = null, rsvp_by = null where id = '82000000-0000-4000-8000-000000000001';
select tests.ok(not (tests.venture(1)).open_after_lock, 'DATE-02 reopening voting clears it');

rollback;
