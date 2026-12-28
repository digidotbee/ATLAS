-- Ask to join after joining has closed (CREW-04, CREW-05, DATE-03; PRD v0.89 *Crew opt-in and sharing*).
--
-- Once a Venture has a date, someone new with the group link can ask to join until it starts, even
-- after the lock or RSVP by closed joining. The Planner lets them in or not. It is the request of
-- 20261224213000: it takes an account, takes no spot, and Let in (make_room) holds one for that
-- account, raising Max crew opt-ins by one if every spot is taken. They RSVP until the start.
-- Nothing changes while the date is open: past Opt in by, joining stays closed until the date is set.
--
-- Run after 20261227040000_crew_plan.sql, and before the client that uses it deploys. The client
-- before it keeps working. It only replaces functions, so it is safe to run again.

-- Whether someone new can ask: whenever joining is open, and on a dated Venture until it starts.
create or replace function public.asking_open(v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.joining_open(v) or (v.launched_at is not null and v.max_opt_ins is not null
    and v.status = 'planning' and v.schedule_start_date is not null and coalesce(now() < public.rsvp_last_chance(v), false));
$$;

revoke all on function public.asking_open(public.ventures) from public, anon, authenticated;

-- Asks for a spot, or to come back. After joining has closed a free spot isn't enough: the Planner decides.
create or replace function public.ask_for_spot(group_token text, response_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  mine uuid;
  account uuid := auth.uid();
  name text;
  missed public.memberships%rowtype;
  held boolean;
begin
  if account is null then
    raise exception 'Log in to ask for a spot' using errcode = '42501';
  end if;
  -- Locking the row serializes this with every join and with Make room.
  select * into v from public.ventures x
    where x.group_token = ask_for_spot.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if v.planner_id = account then
    raise exception 'This is your own Venture' using errcode = '42501';
  end if;
  perform public.lapse_unanswered(v);
  if exists (select 1 from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active') then
    return jsonb_build_object('outcome', 'open');
  end if;

  -- Missed RSVP by, as this account or as the guest whose private link this browser holds.
  select m.* into missed from public.memberships m
    where m.venture_id = v.id and m.status = 'lapsed' and (m.account_id = account
      or (m.account_id is null and exists (select 1 from public.private_access a
        where a.membership_id = m.id and a.purpose = 'member' and a.revoked_at is null
          and a.token_digest = public.token_digest(ask_for_spot.response_token))))
    order by (m.account_id = account) desc nulls last, m.updated_at desc
    limit 1;
  if missed.id is not null then
    if now() >= public.rsvp_last_chance(v) then
      return jsonb_build_object('outcome', 'closed');
    end if;
    if public.my_spot_request(v.id) is not null then
      return jsonb_build_object('outcome', 'asked');
    end if;
    -- The guest's entry becomes this account's, so being let back in works wherever they log in.
    update public.memberships m set account_id = account, updated_at = now() where m.id = missed.id and m.account_id is null;
    insert into public.spot_requests (venture_id, account_id, membership_id, planner_emailed)
      values (v.id, account, missed.id, public.send_email(v.planner_id,
        missed.display_name || ' asked to come back to ' || v.title,
        missed.display_name || ' missed RSVP by for ' || v.title || ' and asked to come back. Open your Plan Board to let them back in.',
        'Open Plan Board', '/ventures/' || v.id || '/plan'));
    return jsonb_build_object('outcome', 'asked');
  end if;

  if not public.asking_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  mine := public.my_spot_request(v.id);
  held := exists (select 1 from public.spot_requests r where r.id = mine and r.status = 'approved');
  -- A free spot is theirs to take only while joining is open, or once the Planner has let them in.
  if ((held or public.joining_open(v)) and public.has_room(v, case when held then mine end))
    or exists (select 1 from public.memberships m
      where m.venture_id = v.id and m.account_id = account and public.takes_spot(m, v)) then
    return jsonb_build_object('outcome', 'open');
  end if;
  if mine is not null then
    return jsonb_build_object('outcome', 'asked');
  end if;
  select btrim(p.display_name) into name from public.profiles p where p.id = account;
  if coalesce(name, '') = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  -- The link can be forwarded, so a Venture holds at most 50 open requests.
  if (select count(*) from public.spot_requests r where r.venture_id = v.id and r.status = 'pending') >= 50 then
    raise exception 'Too many people are waiting for a spot' using errcode = '54000';
  end if;
  insert into public.spot_requests (venture_id, account_id, planner_emailed)
    values (v.id, account, public.send_email(v.planner_id,
      name || ' asked for a spot in ' || v.title,
      name || ' asked for a spot in ' || v.title || case when public.joining_open(v) then '. Every spot is filled. Open your Plan Board to make room.'
        else '. Joining has closed, so it’s up to you. Open your Plan Board to let them in.' end,
      'Open Plan Board', '/ventures/' || v.id || '/plan'));
  return jsonb_build_object('outcome', 'asked');
end;
$$;

-- Where this account's request stands; `ready` lasts until the start on a dated Venture.
create or replace function public.spot_request(group_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('notified', r.planner_emailed, 'email_me', r.email_me, 'status',
      case when r.status = 'approved' and public.asking_open(v) and public.has_room(v, r.id) then 'ready' else 'asked' end)
  from public.ventures v
  join public.spot_requests r on r.id = public.my_spot_request(v.id)
  where v.group_token = spot_request.group_token and v.launched_at is not null;
$$;

-- Who asked. `late` says joining has closed, so the screen offers Let in instead of Make room.
create or replace function public.crew_spot_requests(venture uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
begin
  select * into v from public.ventures x where x.id = venture and x.planner_id = auth.uid();
  if not found then
    raise exception 'Only the Planner sees who asked' using errcode = '42501';
  end if;
  return jsonb_build_object('open', public.asking_open(v), 'late', public.asking_open(v) and not public.joining_open(v), 'requests', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'made', r.status = 'approved',
        'emailed', r.emailed, 'back', r.membership_id is not null, 'name', coalesce(m.display_name, p.display_name)) order by r.created_at, r.id)
      from public.spot_requests r join public.profiles p on p.id = r.account_id
        left join public.memberships m on m.id = r.membership_id
      where r.venture_id = v.id and r.status in ('pending', 'approved')
        and (r.membership_id is null or (m.status = 'lapsed' and now() < public.rsvp_last_chance(v)))), '[]'::jsonb));
end;
$$;

-- Make room or Let in, now until the Venture starts.
create or replace function public.make_room(request uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  asked public.spot_requests%rowtype;
  raising boolean;
begin
  select x.* into v from public.ventures x
    where x.id = (select r.venture_id from public.spot_requests r where r.id = request) and x.planner_id = auth.uid()
    for update;
  if not found then
    raise exception 'Only the Planner can make room' using errcode = '42501';
  end if;
  select * into asked from public.spot_requests r where r.id = request;
  if asked.status in ('approved', 'joined') then
    return jsonb_build_object('outcome', 'made', 'limit', v.max_opt_ins, 'emailed', asked.emailed);
  end if;
  -- Someone who missed RSVP by goes straight back in, with their earlier answers.
  if asked.membership_id is not null then
    perform public.lapse_unanswered(v);
    if now() >= public.rsvp_last_chance(v)
      or not exists (select 1 from public.memberships m where m.id = asked.membership_id and m.status in ('lapsed', 'active')) then
      return jsonb_build_object('outcome', 'closed');
    end if;
    if exists (select 1 from public.memberships m where m.id = asked.membership_id and m.status = 'lapsed') then
      if not public.has_room(v) then
        update public.ventures set max_opt_ins = max_opt_ins + 1 where id = v.id returning * into v;
      end if;
      perform public.restore_member(asked.membership_id, v);
    end if;
    return jsonb_build_object('outcome', 'made', 'limit', v.max_opt_ins,
      'emailed', (select r.emailed from public.spot_requests r where r.id = request));
  end if;
  if not public.asking_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  raising := not public.has_room(v);
  if raising then
    update public.ventures set max_opt_ins = max_opt_ins + 1 where id = v.id returning * into v;
  end if;
  update public.spot_requests set status = 'approved', raised_limit = raising, updated_at = now(),
    emailed = asked.email_me and public.send_email(asked.account_id,
      'There’s room for you in ' || v.title,
      'There’s a spot for you in ' || v.title || '. Log in and answer'
        || case when v.status = 'planning' and not coalesce(public.rsvp_open(v), false) then ' before it starts'
          else coalesce(' by ' || to_char(case when v.status = 'voting' then v.opt_in_by else public.rsvp_closes(v) end
            at time zone v.time_zone, 'FMDy, Mon FMDD'), '') end || ' to take it.',
      'Open the invitation', '/invite/' || v.group_token)
    where id = request;
  return jsonb_build_object('outcome', 'made', 'limit', v.max_opt_ins,
    'emailed', (select r.emailed from public.spot_requests r where r.id = request));
end;
$$;

-- A first RSVP: a spot held by Let in is good until the start.
create or replace function public.rsvp_venture(group_token text, display_name text, answer text, request_key uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member uuid;
  account uuid := auth.uid();
  active_count integer;
  spot uuid;
  held boolean;
  name text := btrim(coalesce(display_name, ''));
begin
  -- Locking the row serializes every join to this Venture, as join_venture does.
  select * into v from public.ventures x
    where x.group_token = rsvp_venture.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if request_key is null then
    raise exception 'A request key is required' using errcode = '22023';
  end if;
  if answer is null or answer not in ('in', 'out') then
    raise exception 'An RSVP is Count me in or Can''t make it' using errcode = '22023';
  end if;
  perform public.lapse_unanswered(v);

  -- A repeated submission from the same page returns the same member.
  select m.id into member from public.memberships m
    where m.venture_id = v.id and m.request_key = rsvp_venture.request_key and m.status = 'active';
  if member is not null then
    if not public.member_can_rsvp(member, v) then
      return jsonb_build_object('outcome', 'closed');
    end if;
    update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = member;
    return jsonb_build_object('outcome', 'joined', 'membership_id', member,
      'token', public.issue_member_token(member, v.id));
  end if;

  -- Signed in and already a member: this RSVP updates the same entry.
  if account is not null then
    select m.id into member from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active';
    if member is not null then
      if not public.member_can_rsvp(member, v) then
        return jsonb_build_object('outcome', 'closed');
      end if;
      update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = member;
      return jsonb_build_object('outcome', 'updated', 'membership_id', member);
    end if;
  end if;

  -- Someone who lapsed can't join again as a new person: the Planner lets them back in.
  if exists (select 1 from public.memberships m where m.venture_id = v.id and m.status = 'lapsed'
      and (m.request_key = rsvp_venture.request_key or m.account_id = account)) then
    return jsonb_build_object('outcome', 'lapsed');
  end if;

  if v.max_opt_ins is null then
    return jsonb_build_object('outcome', 'not_open');
  end if;
  -- Someone the Planner let in answers until the Venture starts. Everyone else new needs joining to be open.
  spot := public.my_spot_request(v.id);
  held := exists (select 1 from public.spot_requests r where r.id = spot and r.status = 'approved');
  if not (public.joining_open(v) or (held and public.asking_open(v))) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  select count(*) into active_count from public.memberships m
    where m.venture_id = v.id and m.status = 'active';
  if active_count + public.reserved_spots(v, spot) >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  if name = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  if length(name) > 60 then
    raise exception 'A name can be at most 60 characters' using errcode = '22023';
  end if;

  insert into public.memberships (venture_id, account_id, display_name, request_key, rsvp, rsvp_at, let_back_in_at)
    -- After RSVP by, let_back_in_at lets them change this answer until the start, as Let back in does.
    values (v.id, account, name, rsvp_venture.request_key, answer, now(), case when public.rsvp_open(v) then null else now() end)
    returning id into member;
  update public.spot_requests set status = 'joined', updated_at = now() where id = spot;
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

-- The invitation: `can_ask` now also covers a date that is set and hasn't started.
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
  -- New people answer with an RSVP: a fixed date, or one locked before anyone answered.
  by_rsvp := v.schedule_mode = 'fixed' or v.open_after_lock;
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
      case
        when by_rsvp then 'rsvp'
        when v.status = 'voting' or v.locked_at >= v.opt_in_by then 'cutoff'
        else 'lock'
      end end,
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

-- Notices: a request after the lock shows on Home like any other.
create or replace function public.my_notices()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'asked', coalesce((select jsonb_agg(jsonb_build_object('venture_id', a.id, 'title', a.title, 'count', a.waiting,
        'name', a.first_name, 'back', a.back) order by a.since) from (
      select v.id, v.title, count(*) as waiting, min(r.created_at) as since, bool_and(r.membership_id is not null) as back,
        (array_agg(coalesce(m.display_name, p.display_name) order by r.created_at))[1] as first_name
      from public.ventures v
        join public.spot_requests r on r.venture_id = v.id and r.status = 'pending'
        join public.profiles p on p.id = r.account_id
        left join public.memberships m on m.id = r.membership_id
      where v.planner_id = auth.uid()
        and case when r.membership_id is null then public.asking_open(v)
          else m.status = 'lapsed' and now() < public.rsvp_last_chance(v) end
      group by v.id, v.title) a), '[]'::jsonb),
    'let_in', coalesce((select jsonb_agg(jsonb_build_object('token', l.group_token, 'title', l.title,
        'planner', coalesce(p.display_name, ''), 'back', l.back) order by l.since) from (
      select v.group_token, v.title, v.planner_id, false as back, r.updated_at as since
        from public.spot_requests r join public.ventures v on v.id = r.venture_id
        where r.account_id = auth.uid() and r.status = 'approved' and public.asking_open(v)
      union all
      select v.group_token, v.title, v.planner_id, true, m.updated_at
        from public.memberships m join public.ventures v on v.id = m.venture_id
        where m.account_id = auth.uid() and m.status = 'active' and m.rsvp is null and public.member_rsvp_open(m, v)
          and (m.let_back_in_at is not null
            or exists (select 1 from public.spot_requests r where r.membership_id = m.id and r.status = 'joined'))) l
      left join public.profiles p on p.id = l.planner_id), '[]'::jsonb));
$$;
