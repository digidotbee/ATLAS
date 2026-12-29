-- Ask again about days added since someone answered (DATE-02). Their earlier answer is kept.
begin;

-- The days that were proposed when this answer was saved. Unknown asks nobody again.
alter table public.availability add column asked datemultirange;

create function public.proposed_days(venture uuid)
returns datemultirange
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(range_agg(daterange(w.start_date, w.end_date, '[]')), '{}'::datemultirange)
  from public.candidate_windows w where w.venture_id = proposed_days.venture;
$$;

-- Nobody is asked again about dates proposed before this ran.
update public.availability a set asked = public.proposed_days(m.venture_id)
  from public.memberships m where m.id = a.membership_id;

-- The days still ahead that this person hasn't been asked about, as runs in order. None once voting is over,
-- or before a first answer, when every day is new.
create function public.new_runs(member uuid, v public.ventures)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('start', lower(r), 'end', upper(r) - 1) order by lower(r)), '[]'::jsonb)
  from public.availability a,
    unnest((public.proposed_days((v).id) - a.asked)
      * datemultirange(daterange((now() at time zone (v).time_zone)::date, null))) r
  where a.membership_id = new_runs.member and (v).status = 'voting' and (v).cancelled_at is null;
$$;
revoke all on function public.proposed_days(uuid), public.new_runs(uuid, public.ventures) from public, anon, authenticated;

-- As in 20261217180000, except that it notes which days were proposed.
create or replace function public.save_availability(member uuid, venture uuid, days date[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(coalesce(days, '{}')) d
    where not exists (
      select 1 from public.candidate_windows w
      where w.venture_id = venture and d between w.start_date and w.end_date
    )
  ) then
    raise exception 'Each day must be a proposed day' using errcode = '22023';
  end if;
  insert into public.availability (membership_id, asked) values (member, public.proposed_days(venture))
    on conflict (membership_id) do update set submitted_at = now(), asked = excluded.asked;
  delete from public.availability_days a where a.membership_id = member;
  insert into public.availability_days (membership_id, day)
    select distinct member, d from unnest(coalesce(days, '{}')) d;
end;
$$;

-- As in 20261224160000, with the days this person hasn't been asked about.
create or replace function public.my_response(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', m.display_name,
      'status', case when public.member_lapsed(m, v) then 'lapsed' else m.status end,
      'rsvp', m.rsvp, 'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null, 'new_runs', public.new_runs(m.id, v), 'days',
      coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
  from public.private_access a
  join public.memberships m on m.id = a.membership_id
  join public.ventures v on v.id = m.venture_id
  where a.token_digest = public.token_digest(my_response.token) and a.purpose = 'member' and a.revoked_at is null;
$$;

-- As in 20261229040000, with the same for the signed-in account's own answer.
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
    -- The Venture went with its Planner's account.
    return case when public.has_notice(invitation.group_token) then jsonb_build_object('cancelled', true, 'title', '', 'planner', '',
      'time_zone', 'UTC', 'state', 'closed', 'runs', '[]'::jsonb, 'dated', null, 'venture_id', null) end;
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
        'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null, 'new_runs', public.new_runs(m.id, v), 'days',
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

-- As in 20261228230000, saying whose answer is from before the newest days.
create or replace function public.crew_roster(venture uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.ventures v where v.id = venture and v.planner_id = auth.uid()) then
    raise exception 'Only the Planner sees the Crew' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(entry order by (entry->>'logged_in')::boolean desc, entry->>'opted_in_at', entry->>'id')
    from (
      select jsonb_build_object(
        'id', m.id,
        'name', coalesce(nullif(btrim(p.display_name), ''), m.display_name),
        'logged_in', m.account_id is not null,
        'photo_path', p.photo_path,
        'opted_in_at', m.opted_in_at,
        'answered', a.membership_id is not null,
        'rsvp', m.rsvp,
        'lapsed', public.member_lapsed(m, v),
        'let_back_in', m.let_back_in_at is not null,
        'sees_homes', m.sees_homes,
        'help', case when m.role = 'collaborator' then 'yes' else m.help_request end,
        'outdated', public.new_runs(m.id, v) <> '[]'::jsonb,
        'days', coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d
          where d.membership_id = m.id), '[]'::jsonb)
      ) as entry
      from public.memberships m
      join public.ventures v on v.id = m.venture_id
      left join public.profiles p on p.id = m.account_id
      left join public.availability a on a.membership_id = m.id
      where m.venture_id = venture and m.status in ('active', 'lapsed')
    ) entries
  ), '[]'::jsonb);
end;
$$;

commit;
