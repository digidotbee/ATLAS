-- Anyone with the link can RSVP to a locked date (DATE-03, DATE-04, CREW-04; PRD v0.89).
--
-- A lock no longer closes joining: until RSVP by, someone new answers Count me in or Can't make it,
-- as on a fixed date, up to Max crew opt-ins, even if they missed Opt in by. Asking the Planner
-- (20261228000000) is left for a full Venture and for after RSVP by. ventures.open_after_lock stays:
-- the client still reads it to choose between Invite your Crew and Share the date.
--
-- Run after 20261228000000_m4_ask_after_lock.sql, and before the client that uses it deploys. The
-- client before it keeps working. It only replaces functions, so it is safe to run again.

-- Whether new people can join, spots aside: while voting until Opt in by, then on the date until RSVP by.
create or replace function public.joining_open(v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select v.launched_at is not null and v.max_opt_ins is not null and (
    (v.schedule_mode = 'decision' and v.status = 'voting' and (v.opt_in_by is null or now() < v.opt_in_by))
    or coalesce(public.rsvp_open(v), false));
$$;

-- The invitation: a locked date is open until RSVP by, and closes for that reason alone.
create or replace function public.invitation(group_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  active_count integer;
  state text;
  planner_name text;
  mine jsonb;
  account uuid := auth.uid();
  dated boolean;
  answering boolean;
  by_rsvp boolean;
  lapsed boolean := false;
begin
  select * into v from public.ventures x
    where x.group_token = invitation.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  answering := public.rsvp_open(v);
  -- Once there's a date, new people answer with an RSVP, whether it was fixed or locked.
  by_rsvp := v.schedule_mode = 'fixed' or dated;
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and public.takes_spot(m, v);
  state := case
    when v.max_opt_ins is null then 'not_open'
    -- A date decision that filled keeps the full message, whatever closed it afterwards.
    when not by_rsvp and active_count >= v.max_opt_ins then 'full'
    when not (
      (v.schedule_mode = 'decision' and v.status = 'voting' and (v.opt_in_by is null or now() < v.opt_in_by))
      or (by_rsvp and answering)
    ) then 'closed'
    -- A spot the Planner made for someone who asked is theirs until they answer.
    when active_count + public.reserved_spots(v) >= v.max_opt_ins then 'full'
    else 'open'
  end;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  if account is not null then
    select jsonb_build_object('name', m.display_name, 'rsvp', m.rsvp,
        'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null, 'days',
        coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
      into mine
      from public.memberships m where m.venture_id = v.id and m.account_id = account and public.takes_spot(m, v);
    -- Someone who lapsed stays lapsed until Let back in, even while new people can join (D7).
    lapsed := mine is null and exists (select 1 from public.memberships m
      where m.venture_id = v.id and m.account_id = account and public.member_lapsed(m, v));
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'time_zone', v.time_zone,
    'length_nights', v.length_nights,
    'opt_in_by', v.opt_in_by,
    'state', state,
    'closed_reason', case when state = 'closed' then
      case when by_rsvp then 'rsvp' else 'cutoff' end end,
    'limit', v.max_opt_ins,
    'runs', coalesce((select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
      from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb),
    'dated', case when dated then jsonb_build_object(
      'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
    'rsvp_by', case when dated then public.rsvp_closes(v) end,
    'rsvp_open', answering,
    'mine', mine,
    -- Only the Planner's own account gets the Venture's ID, for Open Plan Board.
    'venture_id', case when v.planner_id = account then v.id end,
    'can_ask', state in ('full', 'closed') and public.asking_open(v),
    'lapsed', lapsed,
    -- Someone who missed RSVP by can ask to come back until the Venture starts (CREW-08).
    'can_ask_back', dated and now() < public.rsvp_last_chance(v)
  );
end;
$$;
