-- LAUNCH-03, LAUNCH-05. Keep set_proposed_dates available for older clients.
-- Only VentureWrite columns are accepted. Defaults and triggers own planner, token and timestamps.
create function public.write_venture(payload jsonb, runs jsonb, launching boolean)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.ventures := jsonb_populate_record(null::public.ventures, payload);
  saved public.ventures;
  previous_runs jsonb;
begin
  if v.id is null or launching is null or jsonb_typeof(runs) is distinct from 'array' then
    raise exception 'Missing Venture ID, operation or proposed dates' using errcode = '22023';
  end if;

  if launching then
    insert into public.ventures (
      id, launched_at,
      title, destination, region, time_zone, schedule_mode, status, schedule_start_date,
      schedule_end_date, schedule_start_time, schedule_end_time, opt_in_by, window_earliest,
      window_latest, ideal_length, length_nights, planning_headcount, max_opt_ins, rsvp_by,
      card_theme, card_date_format, budget_amount, budget_basis, currency, cushion_pct,
      planning_data
    ) values (
      v.id, now(),
      v.title, v.destination, v.region, v.time_zone, v.schedule_mode, v.status,
      v.schedule_start_date, v.schedule_end_date, v.schedule_start_time, v.schedule_end_time,
      v.opt_in_by, v.window_earliest, v.window_latest, v.ideal_length, v.length_nights,
      v.planning_headcount, v.max_opt_ins, v.rsvp_by, v.card_theme, v.card_date_format,
      v.budget_amount, v.budget_basis, v.currency, v.cushion_pct, v.planning_data
    ) on conflict (id) do nothing returning * into saved;

    if not found then
      -- A retried launch returns the original in full, including its original proposal.
      select * into strict saved from public.ventures where id = v.id and launched_at is not null;
      return to_jsonb(saved) || jsonb_build_object('group_budget', public.group_budget(saved));
    end if;
  else
    update public.ventures set (
      title, destination, region, time_zone, schedule_mode, status, schedule_start_date,
      schedule_end_date, schedule_start_time, schedule_end_time, opt_in_by, window_earliest,
      window_latest, ideal_length, length_nights, planning_headcount, max_opt_ins, rsvp_by,
      card_theme, card_date_format, budget_amount, budget_basis, currency, cushion_pct,
      planning_data
    ) = (
      v.title, v.destination, v.region, v.time_zone, v.schedule_mode, v.status,
      v.schedule_start_date, v.schedule_end_date, v.schedule_start_time, v.schedule_end_time,
      v.opt_in_by, v.window_earliest, v.window_latest, v.ideal_length, v.length_nights,
      v.planning_headcount, v.max_opt_ins, v.rsvp_by, v.card_theme, v.card_date_format,
      v.budget_amount, v.budget_basis, v.currency, v.cushion_pct, v.planning_data
    ) where id = v.id and launched_at is not null returning * into strict saved;
  end if;

  -- The row lock covers the comparison and window changes through commit. Skip unchanged
  -- windows using the actual server state, even if another tab edited them since the last read.
  select coalesce(jsonb_agg(jsonb_build_object('start', start_date, 'end', end_date)
                            order by start_date, end_date), '[]'::jsonb)
    into previous_runs from public.candidate_windows where venture_id = saved.id;
  if runs is distinct from previous_runs then
    perform public.set_proposed_dates(saved.id, runs);
  end if;

  return to_jsonb(saved) || jsonb_build_object('group_budget', public.group_budget(saved));
end;
$$;

revoke all on function public.write_venture(jsonb, jsonb, boolean) from public, anon;
grant execute on function public.write_venture(jsonb, jsonb, boolean) to authenticated;
