-- Home addresses (BOARD-06, CREW-05, PRD v0.86): a home reaches only members the Planner approved.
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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'planner-b@example.test');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, planning_data,
    schedule_start_date, schedule_end_date, rsvp_by)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Holiday dinner', 'UTC',
    'fixed', 'planning', now(), 4, '{}', current_date + 30, current_date + 30, now() + interval '7 days'),
    ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000b', 'Another dinner', 'UTC',
    'fixed', 'planning', now(), 4, '{}', current_date + 30, current_date + 30, now() + interval '7 days');
insert into tests.saved select 'v1', group_token from public.ventures where id = '90000000-0000-4000-8000-000000000001';

create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.member(who text) returns uuid
language sql security definer as $$ select id from public.memberships where display_name = who and venture_id::text like '90000000%'; $$;
create function tests.place(who text, option jsonb) returns jsonb
language sql security definer as $$
  select public.crew_place(option, m, v) from public.memberships m join public.ventures v on v.id = m.venture_id where m.id = tests.member(who);
$$;
create function tests.sees(who text) returns boolean
language sql as $$
  select (e ->> 'sees_homes')::boolean from jsonb_array_elements(public.crew_roster('90000000-0000-4000-8000-000000000001')) e where e ->> 'name' = who;
$$;
grant execute on all functions in schema tests to anon, authenticated;

set local role anon;
select set_config('request.jwt.claims', '', true);
insert into tests.saved select who, public.rsvp_venture(tests.val('v1'), who, 'in', gen_random_uuid()) ->> 'token'
  from unnest(array['Linda', 'Ben']) who;

reset role;
select tests.ok(tests.place('Linda', '{"location":" The café ","placeKind":"public"}') = '{"kind":"public","place":"The café"}',
  'BOARD-06 a public place reaches the Crew');
select tests.ok(tests.place('Linda', '{"location":"12 Sample Street","placeKind":"home","url":"https://example.test","notes":"Gate 4"}') = '{"kind":"home","place":null}',
  'BOARD-06 a home reaches an unapproved member as a home alone');
select tests.ok(tests.place('Linda', '{"location":"12 Sample Street"}') is null
    and tests.place('Linda', '{"location":"12 Sample Street","placeKind":"other"}') is null
    and tests.place('Linda', '{"location":" ","placeKind":"home"}') is null,
  'BOARD-06 an unmarked, unknown or empty place reaches nobody');

set local role anon;
select tests.fails(format('select public.set_sees_homes(%L, true)', tests.member('Linda')), '42501', 'BOARD-06 a guest can’t approve anyone');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select tests.fails(format('select public.set_sees_homes(%L, true)', tests.member('Linda')), '42501', 'BOARD-06 another Planner can’t approve anyone');
select tests.fails(format('update public.memberships set sees_homes = true where id = %L', tests.member('Linda')), '42501', 'BOARD-06 nobody changes it on the table');
select tests.fails($t$select public.crew_place('{}', null::public.memberships, null::public.ventures)$t$, '42501', 'BOARD-06 the rule’s helper is internal');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.ok(not tests.sees('Linda') and not tests.sees('Ben'), 'CREW-05 everyone starts without home addresses');
select public.set_sees_homes(tests.member('Linda'), true);
select tests.ok(tests.sees('Linda') and not tests.sees('Ben'), 'CREW-05 the Planner approves one person');
select tests.ok(tests.place('Linda', '{"location":"12 Sample Street","placeKind":"home"}') = '{"kind":"home","place":"12 Sample Street"}'
    and tests.place('Ben', '{"location":"12 Sample Street","placeKind":"home"}') = '{"kind":"home","place":null}',
  'BOARD-06 only the approved person gets the address');

set local role anon;
select public.submit_rsvp(tests.val('Linda'), 'out');
reset role;
select tests.ok(tests.place('Linda', '{"location":"12 Sample Street","placeKind":"home"}') = '{"kind":"home","place":null}',
  'BOARD-06 someone who can’t make it no longer gets the address');
set local role anon;
select public.submit_rsvp(tests.val('Linda'), 'in');

set local role authenticated;
select public.set_sees_homes(tests.member('Linda'), false);
select tests.ok(tests.place('Linda', '{"location":"12 Sample Street","placeKind":"home"}') = '{"kind":"home","place":null}',
  'BOARD-06 the Planner can take it back');
select public.set_sees_homes(tests.member('Linda'), true);
select public.remove_from_crew(tests.member('Linda'));
select tests.ok(tests.place('Linda', '{"location":"12 Sample Street","placeKind":"home"}') is null, 'BOARD-06 a removed person gets no place at all');
select tests.fails(format('select public.set_sees_homes(%L, true)', tests.member('Linda')), '42501', 'BOARD-06 and can’t be approved');

rollback;
