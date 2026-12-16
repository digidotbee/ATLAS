-- M2 part 2: proposed dates (D5, LAUNCH-03, PRD v0.41).
--
-- The Planner's optional length is `length_nights` (empty when not set, 0 for **One day or
-- evening**). The proposed dates are `candidate_windows`, one row per unbroken run of proposed
-- days; striking a day out splits a run. Times belong to the Venture's schedule, so the window
-- time columns M1 created go. `set_proposed_dates` replaces a Venture's windows in one step and
-- checks the proposal: runs in order, apart, and spanning at most 92 days.

alter table public.ventures
  add column length_nights smallint check (length_nights between 0 and 91);

alter table public.candidate_windows
  drop column start_time,
  drop column end_time;

-- One Venture's proposed dates, replaced as a whole. Runs the caller already has keep their row
-- (same slot key), so later answers keep pointing at them. Row-level security applies: only the
-- Venture's Planner can change its windows.
create or replace function public.set_proposed_dates(venture uuid, runs jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  run jsonb;
  run_start date;
  run_end date;
  previous_end date;
  first_day date;
  keys text[] := '{}';
begin
  if not exists (select 1 from public.ventures v where v.id = venture) then
    raise exception 'Venture not found' using errcode = '42501';
  end if;
  if jsonb_typeof(runs) <> 'array' then
    raise exception 'Proposed dates must be a list' using errcode = '22023';
  end if;

  for run in select value from jsonb_array_elements(runs) loop
    run_start := (run ->> 'start')::date;
    run_end := (run ->> 'end')::date;
    if run_start is null or run_end is null or run_end < run_start then
      raise exception 'Each proposed range needs a start and an end on or after it' using errcode = '22023';
    end if;
    -- In order, and apart: touching runs would be one run.
    if previous_end is not null and run_start <= previous_end + 1 then
      raise exception 'Proposed ranges must be in order and apart' using errcode = '22023';
    end if;
    first_day := coalesce(first_day, run_start);
    if run_end - first_day + 1 > 92 then
      raise exception 'Proposed dates can span at most 92 days' using errcode = '22023';
    end if;
    previous_end := run_end;
    keys := keys || (run_start::text || '/' || run_end::text);
  end loop;

  delete from public.candidate_windows w
  where w.venture_id = venture and not (w.slot_key = any (keys));

  insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select venture, k, split_part(k, '/', 1)::date, split_part(k, '/', 2)::date
  from unnest(keys) as k
  on conflict (venture_id, slot_key) do nothing;
end;
$$;

revoke all on function public.set_proposed_dates(uuid, jsonb) from public, anon;
grant execute on function public.set_proposed_dates(uuid, jsonb) to authenticated;
