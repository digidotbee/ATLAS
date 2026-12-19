-- M2 part 3 tests: memberships, the atomic join and the group link (CREW-04, LAUNCH-04, plan 5.3
-- and 5.4). The race for the last spot runs separately, in scripts/db-race-test.sh, because it
-- needs two connections. Runs in one transaction and rolls back. Each check prints "ok - <name>".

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
  ('00000000-0000-4000-8000-00000000000b', 'planner-b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'crew-c@example.test');

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

-- A launches a date decision for June 4-14, 2027 with June 9 struck out.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into public.ventures (id, title, time_zone, schedule_mode, status, launched_at, opt_in_by) values
  ('30000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles', 'decision', 'voting', now(), now() + interval '3 days'),
  ('30000000-0000-4000-8000-00000000000d', 'Draft', 'America/Los_Angeles', 'decision', 'voting', null, null);
select public.set_proposed_dates('30000000-0000-4000-8000-00000000000a',
  '[{"start":"2027-06-04","end":"2027-06-08"},{"start":"2027-06-10","end":"2027-06-14"}]');
insert into tests.saved
  select 'group', group_token from public.ventures where id = '30000000-0000-4000-8000-00000000000a';
insert into tests.saved
  select 'draft', group_token from public.ventures where id = '30000000-0000-4000-8000-00000000000d';

do $$
begin
  perform tests.ok(
    (select value ~ '^[A-Za-z0-9]{16}$' from tests.saved where name = 'group')
      and (select count(distinct value) from tests.saved) = 2,
    'LAUNCH-04 each Venture gets its own group link token, 16 letters and digits');
end;
$$;

-- Signed out from here: a guest answers through the group link.
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);

do $$
declare
  r jsonb;
begin
  r := public.join_venture((select value from tests.saved where name = 'group'), 'Linda', '{2027-06-05}', gen_random_uuid());
  perform tests.ok(r ->> 'outcome' = 'not_open', 'LAUNCH-04 nobody can join before Max crew opt-ins is set');
end;
$$;

select tests.fails(
  $sql$select public.join_venture((select value from tests.saved where name = 'draft'), 'Linda', '{}', gen_random_uuid())$sql$,
  'P0002', 'CREW-04 a draft''s link admits no one');
select tests.fails(
  $sql$select public.join_venture('not-a-token', 'Linda', '{}', gen_random_uuid())$sql$,
  'P0002', 'CREW-04 an unknown link admits no one');

reset role;
update public.ventures set max_opt_ins = 2 where id = '30000000-0000-4000-8000-00000000000a';
set local role anon;

do $$
declare
  key uuid := gen_random_uuid();
  r jsonb;
  again jsonb;
begin
  r := public.join_venture((select value from tests.saved where name = 'group'), '  Linda  ', '{2027-06-05,2027-06-06}', key);
  perform tests.ok(r ->> 'outcome' = 'joined' and length(r ->> 'token') = 64, 'CREW-04 a first answer joins and returns a private response token');
  insert into tests.saved values ('linda', r ->> 'token'), ('linda_id', r ->> 'membership_id');
  again := public.join_venture((select value from tests.saved where name = 'group'), 'Linda', '{2027-06-07}', key);
  perform tests.ok(again ->> 'membership_id' = r ->> 'membership_id', 'CREW-04 the same submission twice gives one membership');
end;
$$;

select tests.fails(
  $sql$select public.join_venture((select value from tests.saved where name = 'group'), '   ', '{}', gen_random_uuid())$sql$,
  '22023', 'CREW-01 a name is required');
select tests.fails(
  $sql$select public.join_venture((select value from tests.saved where name = 'group'), 'Maya', '{2027-06-09}', gen_random_uuid())$sql$,
  '22023', 'CREW-04 an answer can''t include a struck day');
select tests.fails(
  $sql$select public.join_venture((select value from tests.saved where name = 'group'), 'Maya', '{2027-06-20}', gen_random_uuid())$sql$,
  '22023', 'CREW-04 an answer can''t include a day that isn''t proposed');

do $$
declare
  r jsonb;
begin
  r := public.join_venture((select value from tests.saved where name = 'group'), 'Linda', '{}', gen_random_uuid());
  perform tests.ok(r ->> 'outcome' = 'joined' and r ->> 'membership_id' <> (select value from tests.saved where name = 'linda_id'),
    'CREW-04 two people with the same name join as separate members, and None of these work takes a spot');
  r := public.join_venture((select value from tests.saved where name = 'group'), 'Maya', '{2027-06-05}', gen_random_uuid());
  perform tests.ok(r ->> 'outcome' = 'full' and (r ->> 'limit')::int = 2, 'CREW-04 a full Venture admits no one and gives its limit');
  r := public.submit_availability((select value from tests.saved where name = 'linda'), '{2027-06-12}');
  perform tests.ok(r ->> 'outcome' = 'updated', 'CREW-04 a member can still change their days when the Venture is full');
end;
$$;

select tests.fails(
  $sql$select public.save_availability((select value from tests.saved where name = 'linda_id')::uuid, '30000000-0000-4000-8000-00000000000a', '{}')$sql$,
  '42501', 'CREW-04 a guest can''t write answers except through the join and the response link');
select tests.fails(
  $sql$select public.issue_member_token((select value from tests.saved where name = 'linda_id')::uuid, '30000000-0000-4000-8000-00000000000a')$sql$,
  '42501', 'CREW-04 a guest can''t mint a response token');
select tests.fails(
  $sql$select public.submit_availability('0000', '{}')$sql$,
  'P0002', 'CREW-02 a wrong response token changes nothing');

-- Privacy: guests read nothing directly.
select tests.fails($sql$select * from public.memberships$sql$, '42501', 'CREW-04 a signed-out visitor can''t read the Crew');
select tests.fails($sql$select * from public.private_access$sql$, '42501', 'CREW-04 a signed-out visitor can''t read response access');

-- Back to the Planner.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
begin
  perform tests.ok((select count(*) from public.memberships where status = 'active') = 2, 'CREW-04 the Planner reads exactly two active members');
  perform tests.ok(
    (select array_agg(day order by day) from public.availability_days d
      join public.memberships m on m.id = d.membership_id
      where m.id = (select value from tests.saved where name = 'linda_id')::uuid) = '{2027-06-12}'::date[],
    'CREW-04 the Planner sees each member''s latest answer');
  perform tests.ok(
    (select count(*) from public.availability a
      left join public.availability_days d on d.membership_id = a.membership_id
      where d.day is null) = 1,
    'CREW-06 None of these work saves an answer with no days');
end;
$$;
select tests.fails($sql$select * from public.private_access$sql$, '42501', 'CREW-04 the Planner can''t read response tokens');
select tests.fails(
  $sql$insert into public.memberships (venture_id, display_name, request_key) values ('30000000-0000-4000-8000-00000000000a', 'Sneaky', gen_random_uuid())$sql$,
  '42501', 'CREW-04 members are added only through the join');

do $$
begin
  perform tests.ok(
    not exists (select 1 from information_schema.columns where table_schema = 'public'
      and table_name in ('memberships', 'private_access', 'availability', 'availability_days')
      and (column_name ~ 'email|phone' or column_name = 'token')),
    'CREW-04 no Crew table holds an email address, a phone number or a raw token');
end;
$$;

-- Another account sees no one.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
begin
  perform tests.ok((select count(*) from public.memberships) = 0, 'CREW-04 another account can''t read a Venture''s Crew');
end;
$$;

-- A signed-in member answering again updates the same entry.
reset role;
update public.ventures set max_opt_ins = 3 where id = '30000000-0000-4000-8000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$
declare
  first jsonb;
  second jsonb;
begin
  first := public.join_venture((select value from tests.saved where name = 'group'), 'Cora', '{2027-06-04}', gen_random_uuid());
  second := public.join_venture((select value from tests.saved where name = 'group'), 'Cora', '{2027-06-10}', gen_random_uuid());
  perform tests.ok(first ->> 'outcome' = 'joined' and second ->> 'outcome' = 'updated'
    and second ->> 'membership_id' = first ->> 'membership_id',
    'CREW-02 an account answering again from a new page keeps one membership');
end;
$$;

-- Past Opt in by, the link admits no one new.
reset role;
update public.ventures set max_opt_ins = 10, opt_in_by = now() - interval '1 minute'
  where id = '30000000-0000-4000-8000-00000000000a';
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
begin
  perform tests.ok(
    public.join_venture((select value from tests.saved where name = 'group'), 'Late', '{}', gen_random_uuid()) ->> 'outcome' = 'closed',
    'CREW-04 joining closes at Opt in by');
end;
$$;

rollback;
