-- M2 part 2 tests: proposed dates (D5, LAUNCH-03, plan 5.3). The length is length_nights; the
-- proposed dates are candidate_windows, one row per unbroken run, replaced as a whole by
-- set_proposed_dates. Runs in one transaction and rolls back. Each check prints "ok - <name>".

begin;

create schema tests;
grant usage on schema tests to anon, authenticated;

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

grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'planner-b@example.test');

do $$
begin
  perform tests.ok(
    not exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'candidate_windows' and column_name in ('start_time', 'end_time')),
    'LAUNCH-03 proposed dates carry no times; times belong to the Venture''s schedule'
  );
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.ventures (id, title, time_zone, schedule_mode, length_nights, launched_at) values
  ('20000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles', 'decision', 2, now());

select tests.fails(
  $sql$update public.ventures set length_nights = -1 where id = '20000000-0000-4000-8000-00000000000a'$sql$,
  '23514', 'LAUNCH-03 the length can''t be negative');
select tests.fails(
  $sql$update public.ventures set length_nights = 92 where id = '20000000-0000-4000-8000-00000000000a'$sql$,
  '23514', 'LAUNCH-03 the length fits in 92 days');

-- The PRD example: June 4-14, 2027, with June 9 struck out, is two runs.
select public.set_proposed_dates('20000000-0000-4000-8000-00000000000a',
  '[{"start":"2027-06-04","end":"2027-06-08"},{"start":"2027-06-10","end":"2027-06-14"}]');

do $$
declare
  kept uuid;
begin
  perform tests.ok(
    (select count(*) from public.candidate_windows where venture_id = '20000000-0000-4000-8000-00000000000a') = 2,
    'LAUNCH-03 a struck day splits the proposal into two windows'
  );
  select id into kept from public.candidate_windows where start_date = '2027-06-04';
  perform public.set_proposed_dates('20000000-0000-4000-8000-00000000000a',
    '[{"start":"2027-06-04","end":"2027-06-08"},{"start":"2027-06-11","end":"2027-06-14"}]');
  perform tests.ok(
    (select id from public.candidate_windows where start_date = '2027-06-04') = kept
      and (select count(*) from public.candidate_windows) = 2
      and not exists (select 1 from public.candidate_windows where start_date = '2027-06-10'),
    'LAUNCH-03 saving again keeps unchanged windows and replaces the changed one'
  );
  perform public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[]');
  perform tests.ok((select count(*) from public.candidate_windows) = 0, 'LAUNCH-03 an empty proposal removes every window');
end;
$$;

select tests.fails(
  $sql$select public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[{"start":"2027-01-01","end":"2027-01-01"},{"start":"2027-04-03","end":"2027-04-03"}]')$sql$,
  '22023', 'LAUNCH-03 a proposal spans at most 92 days');
select tests.fails(
  $sql$select public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[{"start":"2027-06-04","end":"2027-06-08"},{"start":"2027-06-09","end":"2027-06-10"}]')$sql$,
  '22023', 'LAUNCH-03 touching ranges must be sent as one run');
select tests.fails(
  $sql$select public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[{"start":"2027-06-08","end":"2027-06-04"}]')$sql$,
  '22023', 'LAUNCH-03 a range ends on or after its start');

do $$
begin
  perform public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[{"start":"2027-01-01","end":"2027-01-01"},{"start":"2027-04-02","end":"2027-04-02"}]');
  perform tests.ok((select count(*) from public.candidate_windows) = 2, 'LAUNCH-03 exactly 92 days is allowed');
end;
$$;

-- B can't see or change A's proposed dates.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select tests.fails(
  $sql$select public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[]')$sql$,
  '42501', 'LAUNCH-03 another account can''t change a Venture''s proposed dates');
do $$
begin
  perform tests.ok((select count(*) from public.candidate_windows) = 0, 'LAUNCH-03 another account can''t read a Venture''s proposed dates');
end;
$$;

-- Signed out: no access to the function.
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.fails(
  $sql$select public.set_proposed_dates('20000000-0000-4000-8000-00000000000a', '[]')$sql$,
  '42501', 'LAUNCH-03 a signed-out visitor can''t set proposed dates');

-- Back to A: untouched.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
begin
  perform tests.ok((select count(*) from public.candidate_windows) = 2, 'LAUNCH-03 the windows are unchanged after another account''s attempts');
end;
$$;

rollback;
