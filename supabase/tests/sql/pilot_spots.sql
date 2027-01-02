-- D15: the R1 measure, read by supabase/reports/pilot_spots.sql. Runs in one transaction and rolls back.
begin;
create schema tests;
create function tests.ok(passed boolean, name text) returns void
language plpgsql as $$
begin
  if passed is not true then raise exception 'FAILED: %', name; end if;
  raise notice 'ok - %', name;
end;
$$;
-- The report itself, run as it is in the SQL Editor.
\set report `cat supabase/reports/pilot_spots.sql`
create table tests.report (query text);
insert into tests.report values (rtrim(:'report', E';\n '));
create function tests.measure(which text) returns jsonb language plpgsql as $$
declare answer jsonb;
begin
  execute 'select to_jsonb(r) - ''counted_on'' - ''which'' from (' || (select query from tests.report) || ') r where r.which = $1' into answer using which;
  return answer;
end;
$$;
create function tests.is(which text, filled integer, available integer, meets boolean) returns boolean language sql as $$
  select tests.measure(which) @> jsonb_build_object('spots_filled', filled, 'spots_available', available, 'meets_target', meets) $$;

insert into public.pilot (starts_at, ends_at) values (now() - interval '1 day', now() + interval '60 days');
insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'maya@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya');
select tests.ok(tests.is('all shared so far', 0, 0, false), 'D15 no Ventures yet reads as nothing, not an error');

insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, card_theme, schedule_start_date, schedule_end_date, rsvp_by)
  values ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Dawn', 'UTC', 'fixed', 'planning', now(), 20, 'storm',
    (now() at time zone 'UTC')::date + 20, (now() at time zone 'UTC')::date + 20, now() + interval '9 days');
-- Never shared, and launched before the pilot: neither counts.
insert into public.ventures (planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, card_theme, opt_in_by) values
  ('00000000-0000-4000-8000-00000000000a', 'Unshared', 'UTC', 'decision', 'voting', now(), 8, null, now() + interval '9 days'),
  ('00000000-0000-4000-8000-00000000000a', 'Earlier test', 'UTC', 'decision', 'voting', '2025-12-01', 8, 'storm', now() + interval '9 days');
create function tests.rsvp(who text, people integer, key uuid default gen_random_uuid(), answer text default 'in') returns jsonb language sql as $$
  select public.rsvp_venture((select group_token from public.ventures where title = 'Dawn'), who, answer, key, people) $$;

select tests.rsvp('Linda', 3);
select tests.rsvp('Person ' || n, 1) from generate_series(1, 7) n;
select tests.ok(tests.is('all shared so far', 10, 20, false), 'D15 10 of 20 falls short of 55%, and one answer for three counts three');
select tests.rsvp('Kai', 1, '00000000-0000-4000-8000-0000000000c1');
select tests.ok(tests.is('all shared so far', 11, 20, true), 'D15 11 of 20 meets 55%');
select tests.rsvp('Kai', 1, '00000000-0000-4000-8000-0000000000c1');
select tests.ok(tests.is('all shared so far', 11, 20, true), 'D15 a repeated response adds no spot');
update public.ventures set planning_headcount = coalesce(planning_headcount, 0) + 5 where title = 'Dawn';
select tests.ok(tests.is('all shared so far', 11, 20, true), 'D15 a headcount change adds no spot');
select tests.ok(tests.is('closed to new answers', 0, 0, false), 'D15 a Venture still taking answers isn''t in the closed row');

select tests.rsvp('Kai', 1, '00000000-0000-4000-8000-0000000000c1', 'out');
select tests.ok(tests.is('all shared so far', 11, 20, true) and tests.measure('all shared so far') ->> 'filled_but_cant_come' = '1',
  'D15 Can''t make it keeps its spot and is counted beside it');
update public.memberships set status = 'removed' where display_name = 'Kai';
select tests.ok(tests.is('all shared so far', 10, 20, false), 'D15 someone removed gives the spot back');
update public.ventures set cancelled_at = now() where title = 'Dawn';
select tests.ok(tests.is('closed to new answers', 10, 20, false), 'D15 a cancelled Venture still counts, as closed');
rollback;
