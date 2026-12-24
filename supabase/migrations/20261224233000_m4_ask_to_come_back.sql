-- Ask to come back (CREW-08; PRD v0.68 *Date Lock-In*).
--
-- Someone who missed RSVP by can ask to come back, the way a visitor to a full Venture asks for a
-- spot (20261224213000): they log in, ORIVOIR emails the Planner, and they can choose to be emailed.
-- A guest who still holds their private link gets their own entry linked to the account they log in
-- with. The Planner's Let back in on the request brings back the entry with its earlier answers,
-- raising Max crew opt-ins by one if every spot is taken. Asking ends when the Venture starts.
-- my_notices() lists what a signed-in person should see in the app: requests waiting on a Planner, and
-- answers waiting for someone who asked.
-- Run after 20261224213000_m4_ask_for_a_spot.sql, and before the client that uses it deploys. The
-- client before it keeps working.

-- Set when the request is to come back: the lapsed entry it is about.
alter table public.spot_requests add column membership_id uuid references public.memberships (id) on delete cascade;

-- Makes a lapsed entry active again, finishes its request to come back, and emails the person if
-- they chose that. Callers hold the Venture's row and have checked for room and the start.
create function public.restore_member(member uuid, v public.ventures)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- While RSVP by is still ahead, after Change the date, they answer by it like everyone else.
  by_rsvp boolean := coalesce(public.rsvp_open(v), false);
begin
  update public.memberships
    set status = 'active', let_back_in_at = case when by_rsvp then null else now() end, updated_at = now()
    where id = member;
  update public.spot_requests r set status = 'joined', updated_at = now(),
    emailed = r.email_me and public.send_email(r.account_id,
      'You’re back in ' || v.title,
      'You’ve been let back into ' || v.title || '. Log in and RSVP '
        || case when by_rsvp then 'by ' || to_char(public.rsvp_closes(v) at time zone v.time_zone, 'FMDy, Mon FMDD') else 'before it starts' end || '.',
      'Open the invitation', '/invite/' || v.group_token)
    where r.membership_id = member and r.status <> 'joined';
end;
$$;

revoke all on function public.restore_member(uuid, public.ventures) from public, anon, authenticated;

-- As in 20261224160000 and 20261224213000, now through restore_member.
create or replace function public.let_back_in(membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member public.memberships%rowtype;
  active_count integer;
begin
  -- Locking the Venture's row serializes this with every join.
  select x.* into v from public.ventures x
    where x.id = (select m.venture_id from public.memberships m where m.id = membership)
      and x.planner_id = auth.uid()
    for update;
  if not found then
    raise exception 'Only the Planner can let someone back in' using errcode = '42501';
  end if;
  perform public.lapse_unanswered(v);
  select * into member from public.memberships m where m.id = membership;
  if member.status = 'active' then
    return jsonb_build_object('outcome', 'let_in');
  end if;
  if member.status <> 'lapsed' then
    raise exception 'This person was removed from the Crew' using errcode = '22023';
  end if;
  if now() >= public.rsvp_last_chance(v) then
    return jsonb_build_object('outcome', 'started');
  end if;
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and m.status = 'active';
  if active_count + public.reserved_spots(v) >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  perform public.restore_member(membership, v);
  return jsonb_build_object('outcome', 'let_in');
end;
$$;

-- Asks for a spot, or to come back after missing RSVP by. `response_token` is the private link this
-- browser holds from answering as a guest, if any. Returns {outcome}: asked, open or closed.
drop function public.ask_for_spot(text);
create function public.ask_for_spot(group_token text, response_token text default null)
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

  if not public.joining_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  mine := public.my_spot_request(v.id);
  if public.has_room(v, case when exists (select 1 from public.spot_requests r where r.id = mine and r.status = 'approved') then mine end)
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
      name || ' asked for a spot in ' || v.title || '. Every spot is filled. Open your Plan Board to make room.',
      'Open Plan Board', '/ventures/' || v.id || '/plan'));
  return jsonb_build_object('outcome', 'asked');
end;
$$;

revoke all on function public.ask_for_spot(text, text) from public, anon, authenticated;
grant execute on function public.ask_for_spot(text, text) to authenticated;

-- Who asked, `back` for someone asking to come back; those leave the list once the Venture starts.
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
  return jsonb_build_object('open', public.joining_open(v), 'requests', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'made', r.status = 'approved',
        'emailed', r.emailed, 'back', r.membership_id is not null, 'name', coalesce(m.display_name, p.display_name)) order by r.created_at, r.id)
      from public.spot_requests r join public.profiles p on p.id = r.account_id
        left join public.memberships m on m.id = r.membership_id
      where r.venture_id = v.id and r.status in ('pending', 'approved')
        and (r.membership_id is null or (m.status = 'lapsed' and now() < public.rsvp_last_chance(v)))), '[]'::jsonb));
end;
$$;

-- Make room, or Let back in for someone asking to come back. Returns {outcome}: made, with the limit
-- and whether the person was emailed, or closed.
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
  if not public.joining_open(v) then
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
        || coalesce(' by ' || to_char(case when v.status = 'voting' then v.opt_in_by else public.rsvp_closes(v) end
          at time zone v.time_zone, 'FMDy, Mon FMDD'), '') || ' to take it.',
      'Open the invitation', '/invite/' || v.group_token)
    where id = request;
  return jsonb_build_object('outcome', 'made', 'limit', v.max_opt_ins,
    'emailed', (select r.emailed from public.spot_requests r where r.id = request));
end;
$$;

-- The invitation, now also saying whether someone who missed RSVP by can still ask.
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
    'can_ask', state = 'full' and public.joining_open(v),
    'lapsed', lapsed,
    -- Someone who missed RSVP by can ask to come back until the Venture starts (CREW-08).
    'can_ask_back', dated and now() < public.rsvp_last_chance(v)
  );
end;
$$;

-- Notices in the app (CREW-04, CREW-05, CREW-08), for the signed-in account:
-- {asked: [{venture_id, title, count, name, back}], let_in: [{token, title, planner, back}]}.
-- `asked` is each Venture of theirs with requests they can still answer; `name` is who asked first, and
-- `back` says everyone waiting there missed RSVP by. `let_in` is each Venture where a spot is held for
-- them, or where they were let back in and haven't answered. Each leaves once it's answered or too late.
create function public.my_notices()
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
        and case when r.membership_id is null then public.joining_open(v)
          else m.status = 'lapsed' and now() < public.rsvp_last_chance(v) end
      group by v.id, v.title) a), '[]'::jsonb),
    'let_in', coalesce((select jsonb_agg(jsonb_build_object('token', l.group_token, 'title', l.title,
        'planner', coalesce(p.display_name, ''), 'back', l.back) order by l.since) from (
      select v.group_token, v.title, v.planner_id, false as back, r.updated_at as since
        from public.spot_requests r join public.ventures v on v.id = r.venture_id
        where r.account_id = auth.uid() and r.status = 'approved' and public.joining_open(v)
      union all
      select v.group_token, v.title, v.planner_id, true, m.updated_at
        from public.memberships m join public.ventures v on v.id = m.venture_id
        where m.account_id = auth.uid() and m.status = 'active' and m.rsvp is null and public.member_rsvp_open(m, v)
          and (m.let_back_in_at is not null
            or exists (select 1 from public.spot_requests r where r.membership_id = m.id and r.status = 'joined'))) l
      left join public.profiles p on p.id = l.planner_id), '[]'::jsonb));
$$;

revoke all on function public.my_notices() from public, anon;
grant execute on function public.my_notices() to authenticated;
