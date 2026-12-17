-- M2 part 4 tests: the invitation page's reads (CREW-01, CREW-02, CREW-04). Only preview-safe
-- fields leave through invitation(); name_in_use() says only yes or no; my_response() needs the
-- private token. Runs in one transaction and rolls back. Each check prints "ok - <name>".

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
  ('00000000-0000-4000-8000-00000000000c', 'crew-c@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez');

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, opt_in_by, max_opt_ins,
    destination, brief_notes, planning_data)
  values ('40000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles',
    'decision', 'voting', now(), now() + interval '3 days', 2, '12 Pine Road', 'Bring boots', '{"secret": true}');
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date) values
  ('40000000-0000-4000-8000-00000000000a', '2027-06-10/2027-06-14', '2027-06-10', '2027-06-14'),
  ('40000000-0000-4000-8000-00000000000a', '2027-06-04/2027-06-08', '2027-06-04', '2027-06-08');
insert into tests.saved select 'group', group_token from public.ventures where id = '40000000-0000-4000-8000-00000000000a';

set local role anon;
select set_config('request.jwt.claims', '', true);

do $$
declare
  card jsonb := public.invitation((select value from tests.saved where name = 'group'));
  r jsonb;
begin
  perform tests.ok(card ->> 'title' = 'Cabin weekend' and card ->> 'planner' = 'Maya' and card ->> 'state' = 'open'
      and card -> 'runs' -> 0 ->> 'start' = '2027-06-04' and jsonb_array_length(card -> 'runs') = 2,
    'CREW-01 the invitation shows the title, the Planner''s first name and the proposed dates in order');
  perform tests.ok(not (card::text ~ 'Pine|boots|secret|Lopez|planner-a'),
    'CREW-01 the invitation carries no address, brief, planning data, surname or email');
  perform tests.ok(public.invitation('nope') is null, 'CREW-01 an unknown link shows nothing');

  r := public.join_venture((select value from tests.saved where name = 'group'), 'Linda', '{2027-06-05}', gen_random_uuid());
  insert into tests.saved values ('linda', r ->> 'token');
  perform tests.ok(public.name_in_use((select value from tests.saved where name = 'group'), ' linda '),
    'CREW-01 a name in use is noticed, whatever its case');
  perform tests.ok(not public.name_in_use((select value from tests.saved where name = 'group'), 'Cora'),
    'CREW-01 a new name is free');
  perform tests.ok(
    (public.my_response((select value from tests.saved where name = 'linda')) ->> 'name') = 'Linda'
      and (public.my_response((select value from tests.saved where name = 'linda')) -> 'days' ->> 0) = '2027-06-05',
    'CREW-02 the private token restores the member''s own name and days');
  perform tests.ok(public.my_response('0000') is null, 'CREW-02 a wrong token restores nothing');

  perform public.join_venture((select value from tests.saved where name = 'group'), 'Ben', '{}', gen_random_uuid());
  card := public.invitation((select value from tests.saved where name = 'group'));
  perform tests.ok(card ->> 'state' = 'full' and (card ->> 'limit')::int = 2, 'CREW-04 a full Venture''s invitation says so, with its limit');
end;
$$;

reset role;
do $$
begin
  perform tests.ok((select count(*) from public.memberships where venture_id = '40000000-0000-4000-8000-00000000000a') = 2, 'CREW-01 opening the invitation takes no spot; only the two answers did');
end;
$$;

-- Signed in as a member: the invitation reopens their entry.
reset role;
update public.ventures set max_opt_ins = 3 where id = '40000000-0000-4000-8000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$
begin
  perform public.join_venture((select value from tests.saved where name = 'group'), 'Cora', '{2027-06-12}', gen_random_uuid());
  perform tests.ok(public.invitation((select value from tests.saved where name = 'group')) -> 'mine' ->> 'name' = 'Cora',
    'CREW-01 an entry the account already has reopens');
end;
$$;

rollback;
