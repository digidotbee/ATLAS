-- M3 part 3 tests: the link preview's read (CREW-07).
-- Runs in one transaction and rolls back. Each check prints "ok - <name>" or stops the run.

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
insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez');

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

-- An open-date Venture whose Planner proposed June 10–14 first, then June 4–8, and struck June 6.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, opt_in_by, max_opt_ins,
    destination, brief_notes, card_theme, card_date_format, planning_data)
  values ('50000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles',
    'decision', 'voting', now(), '2027-06-01 23:59 America/Los_Angeles', 6, '12 Pine Road', 'Bring boots', 'daylight', 'day_first',
    '{"secret": true, "availability": {"proposedRanges": [{"start": "2027-06-10", "end": "2027-06-14"}, {"start": "2027-06-04", "end": "2027-06-08"}], "struckDays": ["2027-06-06"], "notes": "private"}}');
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date) values
  ('50000000-0000-4000-8000-00000000000a', '2027-06-04/2027-06-05', '2027-06-04', '2027-06-05');
-- A fixed date with RSVP by.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, schedule_start_date,
    schedule_end_date, rsvp_by, planning_data)
  values ('50000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-00000000000a', 'Supper club', 'UTC',
    'fixed', 'planning', now(), '2027-06-28', '2027-06-28', '2027-06-17 23:59Z', '{}');
-- Not launched yet.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, planning_data)
  values ('50000000-0000-4000-8000-00000000000c', '00000000-0000-4000-8000-00000000000a', 'Draft', 'UTC', 'decision', 'voting', '{}');
insert into tests.saved select 'open', group_token from public.ventures where id = '50000000-0000-4000-8000-00000000000a';
insert into tests.saved select 'fixed', group_token from public.ventures where id = '50000000-0000-4000-8000-00000000000b';
insert into tests.saved select 'draft', group_token from public.ventures where id = '50000000-0000-4000-8000-00000000000c';

set local role anon;
select set_config('request.jwt.claims', '', true);

do $$
declare
  open_card jsonb := public.invite_preview((select value from tests.saved where name = 'open'));
  fixed_card jsonb := public.invite_preview((select value from tests.saved where name = 'fixed'));
begin
  perform tests.ok(open_card ->> 'title' = 'Cabin weekend' and open_card ->> 'planner' = 'Maya'
      and open_card ->> 'deadline' = '2027-06-01' and open_card ->> 'theme' = 'daylight' and open_card ->> 'date_order' = 'day_first',
    'CREW-07 the preview has the title, the Planner''s first name, Opt in by in the Venture time zone, and the shared theme and date order');
  perform tests.ok(open_card -> 'availability' -> 'proposedRanges' -> 0 ->> 'start' = '2027-06-10'
      and open_card -> 'availability' -> 'struckDays' ->> 0 = '2027-06-06' and open_card -> 'dated' = 'null'::jsonb,
    'CREW-07 the preview keeps the Planner''s order of proposed ranges and their struck days');
  perform tests.ok(not (open_card::text ~ 'Pine|boots|secret|private|Lopez|planner-a|notes'),
    'CREW-07 the preview carries no address, brief, other planning data, surname or email');
  perform tests.ok(fixed_card -> 'dated' ->> 'start' = '2027-06-28' and fixed_card ->> 'deadline' = '2027-06-17'
      and fixed_card -> 'availability' = 'null'::jsonb and fixed_card ->> 'theme' = 'storm',
    'CREW-07 a fixed date previews its date and RSVP by, in Storm until the Planner shares');
  perform tests.ok(public.invite_preview((select value from tests.saved where name = 'draft')) is null
      and public.invite_preview('nope') is null,
    'CREW-07 an unlaunched Venture or unknown link previews nothing');
end;
$$;

reset role;
select tests.ok((select count(*) = 0 from public.memberships where venture_id in ('50000000-0000-4000-8000-00000000000a',
    '50000000-0000-4000-8000-00000000000b', '50000000-0000-4000-8000-00000000000c')), 'CREW-07 a preview takes no spot');

rollback;
