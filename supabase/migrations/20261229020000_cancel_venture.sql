-- Cancel Venture (CREW-13, D22, PRD v0.93 *Cancelling a Venture*).
--
-- Only the Planner cancels, once, and it's final. `cancelled_at` is set by the ordinary save
-- (write_venture), so a stale screen can't cancel over newer changes, and a repeated save keeps the
-- first moment. It isn't a status: the date phase stays as it was.
--
-- After that the group link says only what the Venture was, when it was and who cancelled it. The
-- plan, the Crew, ideas and the photo no longer show, and no answer, request or idea is saved.
-- The Planner keeps it to read. The one thing they can still save is having told the Crew.
--
-- Run after 20261229010000_venture_photos.sql, and before the client that uses it deploys. The client
-- before it keeps working: it never cancels, and a save that doesn't mention cancelling changes nothing.
begin;

alter table public.ventures add column cancelled_at timestamptz;
comment on column public.ventures.cancelled_at is 'When the Planner cancelled (D22). Final. Null while the Venture is live.';

-- Nothing about a cancelled Venture changes. A save from a tab that hasn't noticed gets the kept row
-- back. What stays open is Let your Crew know: whether it was shared, and what sharing records.
create function public.ventures_keep_cancelled()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  kept public.ventures := old;
begin
  kept.revision := new.revision;
  kept.card_theme := new.card_theme;
  kept.card_date_format := new.card_date_format;
  kept.planning_data := old.planning_data - 'unsharedChange' || case when new.planning_data ? 'unsharedChange'
    then jsonb_build_object('unsharedChange', new.planning_data -> 'unsharedChange') else '{}'::jsonb end;
  return kept;
end;
$$;
-- Triggers run in name order, so this one settles the row before the others read it.
create trigger ventures_a_keep_cancelled
before update on public.ventures
for each row when (old.cancelled_at is not null)
execute function public.ventures_keep_cancelled();

-- Every way into the Crew writes one of these tables, so one rule refuses them all, later ones too.
create function public.refuse_when_cancelled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
  venture uuid := (row_data ->> 'venture_id')::uuid;
begin
  -- Deleting an account empties this column, which must always work.
  if tg_op = 'UPDATE' and tg_table_name = 'memberships' and row_data ->> 'account_id' is null
      and to_jsonb(old) ->> 'account_id' is not null then
    return new;
  end if;
  if venture is null then
    select m.venture_id into venture from public.memberships m where m.id = (row_data ->> 'membership_id')::uuid;
  end if;
  if exists (select 1 from public.ventures v where v.id = venture and v.cancelled_at is not null) then
    raise exception 'This Venture was cancelled.' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger memberships_refuse_when_cancelled before insert or update on public.memberships
  for each row execute function public.refuse_when_cancelled();

create trigger availability_refuse_when_cancelled before insert or update on public.availability
  for each row execute function public.refuse_when_cancelled();

create trigger availability_days_refuse_when_cancelled before insert or update on public.availability_days
  for each row execute function public.refuse_when_cancelled();

create trigger spot_requests_refuse_when_cancelled before insert or update on public.spot_requests
  for each row execute function public.refuse_when_cancelled();

create trigger crew_ideas_refuse_when_cancelled before insert or update on public.crew_ideas
  for each row execute function public.refuse_when_cancelled();

create trigger candidate_windows_refuse_when_cancelled before insert or update on public.candidate_windows
  for each row execute function public.refuse_when_cancelled();

revoke all on function public.ventures_keep_cancelled(), public.refuse_when_cancelled() from public, anon, authenticated;

-- Every RSVP deadline is behind a cancelled Venture, which also closes asking and being let back in.
create or replace function public.rsvp_closes(v public.ventures)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when v.cancelled_at is not null then '-infinity'::timestamptz else coalesce(v.rsvp_by, public.rsvp_latest(v.schedule_start_date, v.schedule_start_time, v.time_zone)) end;
$$;

-- Date voting ends with it too.
create or replace function public.joining_open(v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select v.launched_at is not null and v.cancelled_at is null and v.max_opt_ins is not null and (
    (v.schedule_mode = 'decision' and v.status = 'voting' and (v.opt_in_by is null or now() < v.opt_in_by))
    or coalesce(public.rsvp_open(v), false));
$$;

-- Nobody in the Crew sees the plan or its ideas now.
create or replace function public.sees_plan(m public.memberships, v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(v.cancelled_at is null and m.venture_id = v.id and public.takes_spot(m, v) and m.rsvp is distinct from 'out', false);
$$;

create or replace function public.crew_plan(group_token text, response_token text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  me public.memberships%rowtype;
  account uuid := auth.uid();
  last_day integer;
  decided jsonb;
  bring jsonb;
  shared boolean;
begin
  select * into v from public.ventures x
    where x.group_token = crew_plan.group_token and x.launched_at is not null and x.cancelled_at is null;
  if not found then
    return null;
  end if;
  -- The private link this browser holds names the entry the page shows; otherwise the account's own.
  select m.* into me from public.memberships m
    where m.venture_id = v.id and (m.account_id = account or exists (select 1 from public.private_access a
      where a.membership_id = m.id and a.purpose = 'member' and a.revoked_at is null
        and a.token_digest = public.token_digest(crew_plan.response_token))) and m.status = 'active'
    order by (m.account_id = account) nulls first
    limit 1;
  if me.id is null or not public.takes_spot(me, v) or me.rsvp = 'out' then
    return null;
  end if;

  -- With a date, an item left outside it is still the Planner's to move, so it isn't in the plan yet.
  if v.status = 'planning' and v.schedule_start_date is not null then
    last_day := coalesce(v.schedule_end_date, v.schedule_start_date) - v.schedule_start_date;
  end if;

  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'day', i.day,
      'name', i.name,
      'time', case when i.at_time ~ '^[0-9]' then i.at_time end,
      'part', case when i.at_time !~ '^[0-9]' then i.at_time end,
      'place', i.place ->> 'place',
      'home', case when i.place ->> 'kind' = 'home' then true end)) order by i.day nulls first, i.at_time nulls last, i.position)
    into decided
  from (
    select btrim(c.item ->> 'name') as name,
      coalesce(nullif(c.item ->> 'time', ''), case when d.item ->> 'when' ~ '^(morning|afternoon|evening|([01][0-9]|2[0-3]):[0-5][0-9])$' then d.item ->> 'when' end) as at_time,
      public.crew_place(c.item, me, v) as place,
      case when jsonb_typeof(coalesce(d.item, c.item) -> 'day') = 'number' then (coalesce(d.item, c.item) ->> 'day')::numeric::integer end as day,
      c.position
    from jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'candidates') = 'array'
        then v.planning_data -> 'candidates' else '[]'::jsonb end) with ordinality c (item, position)
      left join jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'decisions') = 'array'
        then v.planning_data -> 'decisions' else '[]'::jsonb end) d (item) on d.item ->> 'id' = c.item ->> 'decisionId'
    where c.item ->> 'status' = 'selected'
      -- Travel is the Planner's own unless they asked the Crew about it (isPrivateTravel in board.ts).
      and (coalesce(d.item, c.item) ->> 'category' not in ('flights', 'transport')
        or coalesce(d.item -> 'boardQuestion' = 'true'::jsonb, false))
  ) i
  where i.name <> '' and (i.day is null or last_day is null or i.day <= last_day);

  -- What to bring, without who is bringing it.
  select jsonb_agg(jsonb_build_object('name', btrim(g.item ->> 'name'), 'quantity', g.item -> 'quantity') order by g.position)
    into bring
  from jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'gear') = 'array'
      then v.planning_data -> 'gear' else '[]'::jsonb end) with ordinality g (item, position);

  shared := coalesce(v.planning_data -> 'briefShared' = 'true'::jsonb, false);
  return jsonb_build_object(
    'items', coalesce(decided, '[]'::jsonb),
    'bring', coalesce(bring, '[]'::jsonb),
    'feel', case when shared then coalesce(btrim(v.planning_data #>> '{answers,purpose}'), '') else '' end,
    'avoid', case when shared then coalesce(btrim(v.planning_data #>> '{answers,avoid}'), '') else '' end,
    'notes', case when shared then coalesce(btrim(v.planning_data ->> 'notes'), '') else '' end);
end;
$$;

-- The photo stops showing on the invitation, in chats and through the bucket's own rule.
create or replace function public.invitation_photo(group_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select v.photo_path from public.ventures v
    where v.group_token = invitation_photo.group_token and v.launched_at is not null and v.cancelled_at is null;
$$;

-- What the group link says: the title, the dates it had and the Planner's first name, and no more.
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

-- The chat picture: CANCELLED in place of the dates and deadline, and no photo.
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

-- The same save, which can now cancel. The server's clock says when, and only the first time.
create or replace function public.write_venture(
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
      planning_data, revision, photo_path, photo_position, cancelled_at
    ) = (
      v.title, v.destination, v.region, v.time_zone, v.schedule_mode, v.status,
      v.schedule_start_date, v.schedule_end_date, v.schedule_start_time, v.schedule_end_time,
      v.opt_in_by, v.window_earliest, v.window_latest, v.ideal_length, v.length_nights,
      v.planning_headcount, v.max_opt_ins, v.rsvp_by, v.card_theme, v.card_date_format,
      v.budget_amount, v.budget_basis, v.currency, v.cushion_pct, v.planning_data,
      coalesce(saving_as, gen_random_uuid()),
      -- A client from before photos doesn't name one, and must not remove it.
      case when payload ? 'photo_path' then v.photo_path else ventures.photo_path end,
      case when payload ? 'photo_path' then v.photo_position else ventures.photo_position end,
      coalesce(ventures.cancelled_at, case when v.cancelled_at is not null then now() end)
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

commit;
