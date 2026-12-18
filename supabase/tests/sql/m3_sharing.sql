-- M3 part 1 tests: RSVP by on a fixed date (CREW-08 via the share panel) and the card settings
-- saved when the Planner shares (CREW-07). Runs in one transaction and rolls back.
-- Runs in one transaction and rolls back. Each check prints "ok - <name>" or stops the run.

begin;

create schema tests;
grant usage on schema tests to authenticated;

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

grant execute on all functions in schema tests to authenticated;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.ventures (id, title, time_zone, schedule_mode, status, schedule_start_date, schedule_end_date, schedule_start_time) values
  ('30000000-0000-4000-8000-000000000001', 'Cabin weekend', 'America/Los_Angeles', 'fixed', 'planning', '2027-01-22', '2027-01-24', '16:00');
insert into public.ventures (id, title, time_zone, schedule_mode, status) values
  ('30000000-0000-4000-8000-000000000002', 'Somewhere in June', 'UTC', 'decision', 'voting');

update public.ventures set rsvp_by = '2027-01-19 23:59 America/Los_Angeles' where id = '30000000-0000-4000-8000-000000000001';
select tests.ok((select rsvp_by = timestamptz '2027-01-20 07:59Z' from public.ventures where id = '30000000-0000-4000-8000-000000000001'),
  'CREW-08 a fixed date saves RSVP by as a moment in the Venture time zone');
update public.ventures set rsvp_by = '2027-01-22 16:00 America/Los_Angeles' where id = '30000000-0000-4000-8000-000000000001';
select tests.ok(true, 'CREW-08 RSVP by may be the start itself');
select tests.fails(
  $sql$update public.ventures set rsvp_by = '2027-01-22 16:01 America/Los_Angeles' where id = '30000000-0000-4000-8000-000000000001'$sql$,
  '23514', 'CREW-08 RSVP by can''t be after the Venture starts');
select tests.fails(
  $sql$update public.ventures set schedule_start_date = '2027-01-10', schedule_end_date = '2027-01-12' where id = '30000000-0000-4000-8000-000000000001'$sql$,
  '23514', 'CREW-08 moving the start before a saved RSVP by is refused');
select tests.fails(
  $sql$update public.ventures set rsvp_by = now() + interval '1 day' where id = '30000000-0000-4000-8000-000000000002'$sql$,
  '23514', 'CREW-08 an open date has no RSVP by');

update public.ventures set card_theme = 'daylight', card_date_format = 'day_first' where id = '30000000-0000-4000-8000-000000000002';
select tests.ok((select card_theme = 'daylight' and card_date_format = 'day_first' from public.ventures where id = '30000000-0000-4000-8000-000000000002'),
  'CREW-07 sharing saves the card theme and date order');
select tests.fails(
  $sql$update public.ventures set card_theme = 'neon' where id = '30000000-0000-4000-8000-000000000002'$sql$,
  '23514', 'CREW-07 the card theme is Storm or Daylight');
select tests.fails(
  $sql$update public.ventures set card_date_format = 'year_first' where id = '30000000-0000-4000-8000-000000000002'$sql$,
  '23514', 'CREW-07 the card date order is month first or day first');

rollback;
