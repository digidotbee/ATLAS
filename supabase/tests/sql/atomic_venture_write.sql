-- A bad proposal must roll back the Venture, even after a successful earlier launch.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
declare
  input jsonb := '{
    "id":"20000000-0000-4000-8000-000000000001","title":"Picnic","destination":"","region":"",
    "time_zone":"UTC","schedule_mode":"decision","status":"voting","ideal_length":"",
    "planning_headcount":3,"budget_basis":"per_person","budget_amount":20,
    "currency":"USD","cushion_pct":0,"planning_data":{}
  }';
  original jsonb := '[{"start":"2030-02-01","end":"2030-02-03"}]';
  invalid jsonb := '[{"start":"2030-02-04","end":"2030-02-03"}]';
  result jsonb;
  window_id uuid;
begin
  begin
    perform public.write_venture(input, invalid, true);
    raise exception 'Invalid launch succeeded';
  exception when sqlstate '22023' then null;
  end;
  if exists (select from public.ventures) then raise exception 'Partial launch'; end if;
  raise notice 'ok - invalid windows roll back launch';

  result := public.write_venture(input, original, true);
  select id into strict window_id from public.candidate_windows;
  if (result->>'group_budget')::numeric is distinct from 60 or result->>'group_token' is null then
    raise exception 'Missing computed budget or link';
  end if;
  raise notice 'ok - launch returns computed budget and group link';

  input := input || '{"title":"Changed"}';
  if result is distinct from public.write_venture(input, '[]', true)
    or not exists (select from public.candidate_windows where id = window_id) then
    raise exception 'Launch retry changed data';
  end if;
  raise notice 'ok - launch retry keeps the original row and proposal';

  begin
    perform public.write_venture(input, invalid, false);
    raise exception 'Invalid save succeeded';
  exception when sqlstate '22023' then null;
  end;
  if (select title from public.ventures) is distinct from 'Picnic'
    or not exists (select from public.candidate_windows where id = window_id) then
    raise exception 'Partial save';
  end if;
  raise notice 'ok - invalid dates roll back a title edit';

  result := public.write_venture(input, original, false);
  if result->>'title' is distinct from 'Changed'
    or not exists (select from public.candidate_windows where id = window_id) then
    raise exception 'Edit failed to keep window identity';
  end if;
  raise notice 'ok - editing the title retains the original window';
  perform public.write_venture(input, '[]', false);
  if exists (select from public.candidate_windows) then raise exception 'Old window still present'; end if;
  raise notice 'ok - a cleared proposal removes its windows';
end;
$$;
rollback;

-- PRD v0.76: a save made from an older version never replaces a newer one.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
declare
  input jsonb := '{
    "id":"20000000-0000-4000-8000-000000000001","title":"Picnic","destination":"","region":"",
    "time_zone":"UTC","schedule_mode":"decision","status":"voting","ideal_length":"",
    "planning_headcount":3,"budget_basis":"total","currency":"USD","cushion_pct":0,"max_opt_ins":4,"planning_data":{}
  }';
  runs jsonb := '[{"start":"2030-02-01","end":"2030-02-03"}]';
  first uuid;
  mine uuid := '40000000-0000-4000-8000-000000000001';
  again uuid := '40000000-0000-4000-8000-000000000002';
  result jsonb;
begin
  first := (public.write_venture(input, runs, true) ->> 'revision')::uuid;
  result := public.write_venture(input || '{"title":"Lake"}', runs, false, array[first], mine);
  if result ->> 'title' is distinct from 'Lake' or (result ->> 'revision')::uuid is distinct from mine or result ? 'outdated' then
    raise exception 'A current save was refused: %', result;
  end if;
  raise notice 'ok - LAUNCH-03 a save made from the current version saves, as the version it named';

  result := public.write_venture(input || '{"title":"Old tab"}', '[]', false, array[first], again);
  if result -> 'outdated' is distinct from 'true' or result ->> 'title' is distinct from 'Lake'
    or (select title from public.ventures) is distinct from 'Lake' or not exists (select from public.candidate_windows) then
    raise exception 'An older version replaced a newer one: %', result;
  end if;
  raise notice 'ok - LAUNCH-03 a save made from an older version changes nothing, dates included, and returns the newer one';

  -- The answer to `mine` was lost, so the client still names it with the version before it.
  result := public.write_venture(input || '{"title":"Lake day"}', runs, false, array[first, mine], again);
  if result ? 'outdated' or result ->> 'title' is distinct from 'Lake day' then raise exception 'A retry was refused'; end if;
  raise notice 'ok - LAUNCH-03 a retry after a lost answer is never refused by its own earlier save';

  update public.ventures set max_opt_ins = 5;
  result := public.write_venture(input, runs, false, array[again], gen_random_uuid());
  if result -> 'outdated' is distinct from 'true' or (select max_opt_ins from public.ventures) <> 5 then
    raise exception 'An older tab lowered the limit';
  end if;
  raise notice 'ok - CREW-05 an older tab can''t lower Max crew opt-ins after Make room raised it';

  result := public.write_venture(input || '{"title":"Before the update"}', runs, false);
  if result ->> 'title' is distinct from 'Before the update' or (result ->> 'revision')::uuid = again then
    raise exception 'The earlier client can''t save';
  end if;
  raise notice 'ok - M1 the client from before this still saves, and its save makes a new version';

  delete from public.ventures;
  if public.write_venture(input, runs, false, array[again], gen_random_uuid()) is distinct from '{"gone": true}' then
    raise exception 'A deleted Venture came back';
  end if;
  raise notice 'ok - M1 a save to a deleted Venture says it is gone';
end;
$$;
rollback;
