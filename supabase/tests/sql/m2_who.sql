-- M2 part 5 tests: the Planner's Who view and Remove from Crew (CREW-05, CREW-09). Runs in one
-- transaction and rolls back. Each check prints "ok - <name>".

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
  ('00000000-0000-4000-8000-0000000000a5', 'planner-who@example.test'),
  ('00000000-0000-4000-8000-0000000000c5', 'crew-who@example.test'),
  ('00000000-0000-4000-8000-0000000000d5', 'stranger-who@example.test');
insert into public.profiles (id, display_name, photo_path) values
  ('00000000-0000-4000-8000-0000000000a5', 'Maya Lopez', null),
  ('00000000-0000-4000-8000-0000000000c5', 'Cora Bell', '00000000-0000-4000-8000-0000000000c5/face.jpg');

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, opt_in_by, max_opt_ins)
  values ('50000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000a5', 'Cabin weekend', 'America/Los_Angeles',
    'decision', 'voting', now(), now() + interval '3 days', 2);
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date) values
  ('50000000-0000-4000-8000-00000000000a', '2027-06-04/2027-06-08', '2027-06-04', '2027-06-08');
insert into tests.saved select 'group', group_token from public.ventures where id = '50000000-0000-4000-8000-00000000000a';

-- Linda answers as a guest, then Cora answers signed in.
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
begin
  insert into tests.saved values ('linda',
    public.join_venture((select value from tests.saved where name = 'group'), 'Linda', '{2027-06-05}', gen_random_uuid()) ->> 'token');
end;
$$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c5","role":"authenticated"}', true);
do $$
begin
  perform public.join_venture((select value from tests.saved where name = 'group'), 'Coco', '{}', gen_random_uuid());
  perform tests.fails('select public.crew_roster(''50000000-0000-4000-8000-00000000000a'')', '42501',
    'CREW-05 a member can''t read the Crew list');
  perform tests.ok(public.crew_counts() = '{}'::jsonb, 'CREW-05 a member gets no spot counts for Ventures they don''t plan');
end;
$$;

-- The Planner.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}', true);
do $$
declare
  roster jsonb := public.crew_roster('50000000-0000-4000-8000-00000000000a');
begin
  perform tests.ok(jsonb_array_length(roster) = 2, 'CREW-05 Who lists the two people who opted in');
  perform tests.ok(roster -> 0 ->> 'name' = 'Cora Bell' and (roster -> 0 ->> 'logged_in')::boolean
      and roster -> 0 ->> 'photo_path' like '%/face.jpg' and roster -> 1 ->> 'name' = 'Linda',
    'CREW-09 members who logged in come first, with their account name and photo');
  perform tests.ok(roster -> 1 -> 'days' ->> 0 = '2027-06-05' and jsonb_array_length(roster -> 0 -> 'days') = 0
      and (roster -> 0 ->> 'answered')::boolean,
    'CREW-09 each name has its latest answer; None of these work is an answer with no days');
  perform tests.ok(not (roster::text ~ 'example.test|token|digest'), 'CREW-09 the Crew list carries no email address or token');
  insert into tests.saved values ('linda_id', roster -> 1 ->> 'id');
  perform tests.ok((public.crew_counts() ->> '50000000-0000-4000-8000-00000000000a')::int = 2,
    'CREW-05 Venture cards get the spots filled on each of the Planner''s Ventures');
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d5","role":"authenticated"}', true);
do $$
begin
  perform tests.fails(format('select public.remove_from_crew(%L)', (select value from tests.saved where name = 'linda_id')), '42501',
    'CREW-05 only the Planner can remove someone');
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}', true);
do $$
begin
  perform public.remove_from_crew((select value from tests.saved where name = 'linda_id')::uuid);
  perform tests.ok(jsonb_array_length(public.crew_roster('50000000-0000-4000-8000-00000000000a')) = 1,
    'CREW-05 a removed member leaves Who and the counts');
end;
$$;

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare
  r jsonb;
begin
  perform tests.ok(public.my_response((select value from tests.saved where name = 'linda')) is null,
    'CREW-05 Remove from Crew revokes the member''s private response access');
  perform tests.fails(format('select public.submit_availability(%L, ''{2027-06-06}'')', (select value from tests.saved where name = 'linda')),
    'P0002', 'CREW-05 a removed member''s old link can''t change an answer');
  r := public.join_venture((select value from tests.saved where name = 'group'), 'Linda', '{2027-06-06}', gen_random_uuid());
  perform tests.ok(r ->> 'outcome' = 'joined', 'CREW-05 removing someone frees a spot, and they can opt in again with the shared link');
end;
$$;

reset role;
do $$
begin
  perform tests.ok(exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Planners read their Crew''s profile photos'),
    'CREW-09 Planners may read their active members'' profile photos');
end;
$$;

rollback;
