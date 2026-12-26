-- LAUNCH-03, DATE-03 (PRD v0.76): a tab or device showing an older version of a Venture can't save
-- over a newer one. Each saved version has an ID, `revision`. A save names the versions it was made
-- from; if the Venture has moved on, nothing is written and the newer version comes back.
--
-- The client from before this keeps working: it names no versions, so its saves aren't checked.
-- Run this before the new client deploys, which reads `revision`.
begin;

alter table public.ventures add column revision uuid not null default gen_random_uuid();

-- Every change makes a new version, whoever makes it (Make room raises Max crew opt-ins, for one).
create or replace function public.ventures_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.launched_at is not null and new.launched_at is distinct from old.launched_at then
    raise exception 'A launched Venture stays launched' using errcode = '23514';
  end if;
  new.updated_at := pg_catalog.now();
  if new.revision is not distinct from old.revision then
    new.revision := pg_catalog.gen_random_uuid();
  end if;
  return new;
end;
$$;

-- `made_from`: the versions this save may replace, or null to skip the check. A client that never
-- heard back names the versions it tried to save too, so its own save is never taken for someone else's.
-- `saving_as`: the new version's ID, chosen by the client for that reason.
-- Returns the saved row; or the newer row with "outdated": true; or {"gone": true} once deleted.
drop function public.write_venture(jsonb, jsonb, boolean);
create function public.write_venture(
  payload jsonb, runs jsonb, launching boolean, made_from uuid[] default null, saving_as uuid default null
)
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
      planning_data, revision
    ) = (
      v.title, v.destination, v.region, v.time_zone, v.schedule_mode, v.status,
      v.schedule_start_date, v.schedule_end_date, v.schedule_start_time, v.schedule_end_time,
      v.opt_in_by, v.window_earliest, v.window_latest, v.ideal_length, v.length_nights,
      v.planning_headcount, v.max_opt_ins, v.rsvp_by, v.card_theme, v.card_date_format,
      v.budget_amount, v.budget_basis, v.currency, v.cushion_pct, v.planning_data,
      coalesce(saving_as, gen_random_uuid())
    ) where id = v.id and launched_at is not null and (made_from is null or revision = any (made_from))
    returning * into saved;

    if not found then
      select * into saved from public.ventures where id = v.id and launched_at is not null;
      if found then
        return to_jsonb(saved) || jsonb_build_object('group_budget', public.group_budget(saved), 'outdated', true);
      elsif made_from is null then
        raise exception 'This Venture isn''t in your account' using errcode = 'P0002';
      end if;
      return jsonb_build_object('gone', true);
    end if;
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

revoke all on function public.write_venture(jsonb, jsonb, boolean, uuid[], uuid) from public, anon;
grant execute on function public.write_venture(jsonb, jsonb, boolean, uuid[], uuid) to authenticated;

commit;
