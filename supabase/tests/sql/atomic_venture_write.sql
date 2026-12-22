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
