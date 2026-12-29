-- Takes 20261229040000_account_deletion.sql back out. Run it only if that migration has to go, and put back a
-- client that doesn't use it first. Accounts and answers already deleted stay deleted.
-- It stops, changing nothing, while a deletion is unfinished: taking the check away would let a half-deleted
-- account back in. Bare notices are lost, so links to those Ventures say This invitation isn't available.
begin;

do $$
begin
  if exists (select 1 from public.deletions where finished_at is null) then
    raise exception 'A deletion is still being finished. Let the cleanup Worker finish it first.';
  end if;
end;
$$;

alter role authenticator reset pgrst.db_pre_request;
drop policy "A deleted account reaches no files" on storage.objects;

-- The two reads as 20261229020000_cancel_venture.sql left them.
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
  if v.cancelled_at is not null then
    select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
    return jsonb_build_object(
      'cancelled', true,
      'title', v.title,
      'planner', coalesce(planner_name, ''),
      'time_zone', v.time_zone,
      'state', 'closed',
      'runs', case when dated then '[]'::jsonb else coalesce(
        (select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
          from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb) end,
      'dated', case when dated then jsonb_build_object(
        'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
      'venture_id', case when v.planner_id = account then v.id end);
  end if;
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

create or replace function public.invite_preview(group_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  planner_name text;
  availability jsonb;
  dated boolean;
begin
  select * into v from public.ventures x
    where x.group_token = invite_preview.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  if v.cancelled_at is not null then
    return jsonb_build_object('cancelled', true, 'title', v.title, 'planner', coalesce(planner_name, ''), 'dated', null,
      'availability', null, 'runs', '[]'::jsonb, 'deadline', null, 'photo', null,
      'theme', coalesce(v.card_theme, 'storm'), 'date_order', coalesce(v.card_date_format, 'month_first'));
  end if;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  if not dated then
    availability := jsonb_strip_nulls(jsonb_build_object(
      'proposedRanges', v.planning_data -> 'availability' -> 'proposedRanges',
      'struckDays', v.planning_data -> 'availability' -> 'struckDays'
    ));
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'dated', case when dated then jsonb_build_object(
      'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
    'availability', availability,
    -- Proposals saved before proposedRanges existed fall back to the chronological runs.
    'runs', case when dated then '[]'::jsonb else coalesce(
      (select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
        from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb) end,
    'deadline', to_char(
      case when dated then v.rsvp_by else v.opt_in_by end at time zone v.time_zone, 'YYYY-MM-DD'),
    'photo', v.photo_path,
    'theme', coalesce(v.card_theme, 'storm'),
    'date_order', coalesce(v.card_date_format, 'month_first')
  );
end;
$$;

drop function public.delete_again(text[]), public.tidy_deletions(), public.finish_deletion(uuid), public.deletion_files(uuid),
  public.account_files(uuid), public.deletion_jobs(), public.subject_digest(uuid), public.delete_answer(text), public.deletion_status(text),
  public.delete_account(text, text[]), public.start_deletion(), public.erase_answer(text), public.erase_account(uuid),
  public.erase_from_crews(uuid), public.venture_active(public.ventures), public.check_request(), public.account_open(), public.has_notice(text);
drop table public.cancellation_notices, public.deletions, public.deletion_starts;

commit;

notify pgrst, 'reload config';
notify pgrst, 'reload schema';
