-- M3 shorter group links (LAUNCH-04, CREW-07): new tokens are 16 letters and digits, old ones still work.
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

-- A thousand fresh tokens: all the new shape, none repeated, and every character in use.
do $$
declare
  tokens text[] := array(select public.new_group_token() from generate_series(1, 1000));
begin
  perform tests.ok((select bool_and(t ~ '^[A-Za-z0-9]{16}$') from unnest(tokens) t),
    'LAUNCH-04 a new group link token is 16 letters and digits');
  perform tests.ok((select count(distinct t) = 1000 from unnest(tokens) t),
    'LAUNCH-04 new group link tokens don''t repeat');
  perform tests.ok((select count(distinct c) = 62 from unnest(tokens) t, regexp_split_to_table(t, '') c),
    'LAUNCH-04 new group link tokens draw on all 62 letters and digits');
end;
$$;

-- A Venture the Planner creates signed in gets the short token.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into public.ventures (id, title, time_zone, launched_at)
  values ('60000000-0000-4000-8000-00000000000a', 'Supper club', 'UTC', now());
select tests.ok((select group_token ~ '^[A-Za-z0-9]{16}$' from public.ventures where id = '60000000-0000-4000-8000-00000000000a'),
  'LAUNCH-04 a Venture the Planner creates gets a 16-character group link');
reset role;

-- A Venture launched before the change keeps its 64-character link, and it still works.
insert into public.ventures (id, planner_id, title, time_zone, launched_at, group_token, planning_data)
  values ('60000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'UTC', now(),
    'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2', '{}');

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok(public.invite_preview('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2') ->> 'title' = 'Cabin weekend'
    and public.invitation('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2') is not null,
  'CREW-07 a link shared before the change still previews and opens the invitation');
select tests.fails('select public.new_group_token()', '42501',
  'LAUNCH-04 a visitor without an account can''t mint group link tokens');
reset role;

rollback;
