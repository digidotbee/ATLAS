-- Asking again about added days (DATE-02). Runs in one transaction and rolls back.
begin;
create schema tests;
create function tests.ok(passed boolean, name text) returns void
language plpgsql as $$
begin
  if passed is not true then raise exception 'FAILED: %', name; end if;
  raise notice 'ok - %', name;
end;
$$;
create function tests.as(who text) returns void language sql as $$ select set_config('request.jwt.claims',
  case when who is null then '' else jsonb_build_object('sub', '00000000-0000-4000-8000-00000000000' || who, 'role', 'authenticated')::text end, true); $$;
-- Days from today, so the test never ages.
create function tests.day(n integer) returns date language sql stable as $$ select (now() at time zone 'UTC')::date + n $$;
create function tests.run(a integer, b integer) returns jsonb language sql stable as $$ select jsonb_build_object('start', tests.day(a), 'end', tests.day(b)) $$;
grant usage on schema tests to anon, authenticated;
create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'maya@example.test'), ('00000000-0000-4000-8000-00000000000c', 'cora@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya'), ('00000000-0000-4000-8000-00000000000c', 'Cora');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, opt_in_by, max_opt_ins)
  values ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin', 'UTC', 'decision', 'voting', now(), now() + interval '9 days', 5);
insert into tests.saved select 'group', group_token from public.ventures;
create function tests.propose(runs jsonb) returns void language sql as $$ select public.set_proposed_dates('a0000000-0000-4000-8000-000000000001', runs) $$;
create function tests.asks(who text) returns jsonb language sql stable as $$ select public.my_response((select value from tests.saved where name = who)) -> 'new_runs' $$;

select tests.as('a');
set local role authenticated;
select tests.propose(jsonb_build_array(tests.run(20, 24)));
reset role;

-- Linda answers as a guest, and Cora signed in.
select tests.as(null);
set local role anon;
insert into tests.saved select 'linda', public.join_venture((select value from tests.saved where name = 'group'), 'Linda', array[tests.day(21)], gen_random_uuid()) ->> 'token';
select tests.ok(tests.asks('linda') = '[]', 'DATE-02 nobody is asked again about what they just answered');
reset role;
select tests.as('c');
set local role authenticated;
select public.join_venture((select value from tests.saved where name = 'group'), 'Cora', array[tests.day(22)], gen_random_uuid());
reset role;

-- Maya takes days away: nothing new to ask.
select tests.as('a');
set local role authenticated;
select tests.propose(jsonb_build_array(tests.run(20, 22)));
select tests.ok(tests.asks('linda') = '[]', 'DATE-02 taking days away asks nobody again');
-- Then puts one back and adds two runs, one touching the old days.
select tests.propose(jsonb_build_array(tests.run(20, 26), tests.run(30, 31)));
select tests.ok(tests.asks('linda') = jsonb_build_array(tests.run(25, 26), tests.run(30, 31)), 'DATE-02 only the added days are asked about, in order');
select tests.ok(count(*) = 2 and bool_and((m ->> 'outdated')::boolean) and bool_and((m ->> 'answered')::boolean) and bool_and(jsonb_array_length(m -> 'days') = 1),
  'DATE-02 the Planner sees who hasn’t answered the new dates, with earlier answers kept')
  from jsonb_array_elements(public.crew_roster('a0000000-0000-4000-8000-000000000001')) m;
reset role;

select tests.as('c');
set local role authenticated;
select tests.ok(public.invitation((select value from tests.saved where name = 'group')) -> 'mine' -> 'new_runs' = jsonb_build_array(tests.run(25, 26), tests.run(30, 31)),
  'DATE-02 someone signed in is asked too');
reset role;

-- Linda answers again, with none of the new days.
select tests.as(null);
set local role anon;
select public.submit_availability((select value from tests.saved where name = 'linda'), array[tests.day(21)]);
select tests.ok(tests.asks('linda') = '[]', 'DATE-02 answering again settles it, whatever the answer');
select tests.ok(not has_function_privilege('anon', 'public.new_runs(uuid, public.ventures)', 'execute')
  and not has_function_privilege('authenticated', 'public.save_availability(uuid, uuid, date[])', 'execute'), 'DATE-02 the helpers stay private');
reset role;
select tests.as('a');
set local role authenticated;
select tests.ok(count(*) filter (where (m ->> 'outdated')::boolean) = 1, 'DATE-02 only Cora is left to answer')
  from jsonb_array_elements(public.crew_roster('a0000000-0000-4000-8000-000000000001')) m;
reset role;

-- Days that have passed aren't asked about, and a lock ends it.
update public.candidate_windows set start_date = tests.day(-3), end_date = tests.day(1) where start_date = tests.day(30);
select tests.ok((select public.new_runs(m.id, v) from public.memberships m join public.ventures v on v.id = m.venture_id where m.display_name = 'Linda')
  = jsonb_build_array(tests.run(0, 1)), 'DATE-02 only days still ahead are asked about');
update public.ventures set status = 'planning', schedule_start_date = tests.day(21), schedule_end_date = tests.day(22);
select tests.ok(tests.asks('linda') = '[]', 'DATE-02 a locked date ends the asking');
rollback;
