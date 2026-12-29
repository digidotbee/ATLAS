-- One answer can cover several people (CREW-04, CREW-06, DATE-01, DATE-04). `party` is only a number: no names
-- and no ages. Each person takes one spot of Max crew opt-ins. An answer of Can't make it or None of these work
-- holds one spot, so its number goes back to one.
begin;

alter table public.memberships add column party integer not null default 1
  constraint memberships_party_check check (party between 1 and 20);

create function public.spots_taken(v public.ventures)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(m.party), 0)::integer from public.memberships m where m.venture_id = v.id and public.takes_spot(m, v);
$$;

-- The most people one answer can cover: the spots left without this member's own, at least as many as it
-- covers already, and never more than 20. `spot` is a request whose held spot this answer would take.
create function public.party_room(v public.ventures, member uuid, spot uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select least(20, greatest(1, (select m.party from public.memberships m where m.id = member),
    v.max_opt_ins - public.reserved_spots(v, spot) - coalesce((select sum(m.party) from public.memberships m
      where m.venture_id = v.id and m.id is distinct from member and public.takes_spot(m, v)), 0)))::integer;
$$;

-- How many people an answer covers. A page from before this names no number, which keeps the one saved.
create function public.party_wanted(member uuid, party_size integer, coming boolean)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if party_size not between 1 and 20 then
    raise exception 'An answer covers 1 to 20 people' using errcode = '22023';
  end if;
  if coming is not true then
    return 1;
  end if;
  return coalesce(party_size, (select m.party from public.memberships m where m.id = member), 1);
end;
$$;
revoke all on function public.spots_taken(public.ventures), public.party_room(public.ventures, uuid, uuid),
  public.party_wanted(uuid, integer, boolean) from public, anon, authenticated;

-- The rest are as they were, except that spots count people and the four answers take a number.
drop function public.submit_availability(text, date[]);
drop function public.submit_rsvp(text, text);
drop function public.join_venture(text, text, date[], uuid);
drop function public.rsvp_venture(text, text, text, uuid);

create or replace function public.has_room(v public.ventures, request uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.spots_taken(v) + public.reserved_spots(v, request) < v.max_opt_ins;
$$;

create or replace function public.crew_counts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(v.id, public.spots_taken(v)), '{}'::jsonb)
  from public.ventures v where v.planner_id = auth.uid();
$$;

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
  active_count := public.spots_taken(v);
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
        'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null,
        'party', m.party, 'room', public.party_room(v, m.id), 'new_runs', public.new_runs(m.id, v), 'days',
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
    -- How many people a new answer can cover, with the spot the Planner may be holding for them.
    'room', public.party_room(v, null, public.my_spot_request(v.id)),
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

create or replace function public.my_response(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', m.display_name,
      'status', case when public.member_lapsed(m, v) then 'lapsed' else m.status end,
      'rsvp', m.rsvp, 'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null,
      'party', m.party, 'room', public.party_room(v, m.id), 'new_runs', public.new_runs(m.id, v), 'days',
      coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
  from public.private_access a
  join public.memberships m on m.id = a.membership_id
  join public.ventures v on v.id = m.venture_id
  where a.token_digest = public.token_digest(my_response.token) and a.purpose = 'member' and a.revoked_at is null;
$$;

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
        'party', m.party,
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

create function public.submit_availability(token text, days date[], party_size integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  access public.private_access%rowtype;
  v public.ventures%rowtype;
  member_status text;
  people integer;
begin
  select * into access from public.private_access a
    where a.token_digest = public.token_digest(token) and a.purpose = 'member' and a.revoked_at is null;
  if not found then
    raise exception 'Response link not found' using errcode = 'P0002';
  end if;
  select * into v from public.ventures x where x.id = access.venture_id for update;
  select m.status into member_status from public.memberships m where m.id = access.membership_id;
  if member_status <> 'active' then
    return jsonb_build_object('outcome', 'removed');
  end if;
  if v.status <> 'voting' then
    return jsonb_build_object('outcome', 'closed');
  end if;
  people := public.party_wanted(access.membership_id, party_size, cardinality(days) > 0);
  if people > public.party_room(v, access.membership_id) then
    return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, access.membership_id));
  end if;
  update public.memberships set party = people, updated_at = now() where id = access.membership_id;
  perform public.save_availability(access.membership_id, v.id, days);
  return jsonb_build_object('outcome', 'updated', 'membership_id', access.membership_id);
end;
$$;

create function public.submit_rsvp(token text, answer text, party_size integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  access public.private_access%rowtype;
  v public.ventures%rowtype;
  member_status text;
  people integer;
begin
  select * into access from public.private_access a
    where a.token_digest = public.token_digest(token) and a.purpose = 'member' and a.revoked_at is null;
  if not found then
    raise exception 'Response link not found' using errcode = 'P0002';
  end if;
  if answer is null or answer not in ('in', 'out') then
    raise exception 'An RSVP is Count me in or Can''t make it' using errcode = '22023';
  end if;
  select * into v from public.ventures x where x.id = access.venture_id for update;
  perform public.lapse_unanswered(v);
  select m.status into member_status from public.memberships m where m.id = access.membership_id;
  if member_status = 'lapsed' then
    return jsonb_build_object('outcome', 'lapsed');
  end if;
  if member_status <> 'active' then
    return jsonb_build_object('outcome', 'removed');
  end if;
  if not public.member_can_rsvp(access.membership_id, v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  people := public.party_wanted(access.membership_id, party_size, answer = 'in');
  if people > public.party_room(v, access.membership_id) then
    return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, access.membership_id));
  end if;
  update public.memberships set rsvp = answer, party = people, rsvp_at = now(), updated_at = now() where id = access.membership_id;
  return jsonb_build_object('outcome', 'updated', 'membership_id', access.membership_id);
end;
$$;

create function public.join_venture(group_token text, display_name text, days date[], request_key uuid, party_size integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member uuid;
  account uuid := auth.uid();
  people integer;
  spot uuid;
  name text := btrim(coalesce(display_name, ''));
begin
  -- Locking the row serializes every join to this Venture.
  select * into v from public.ventures x
    where x.group_token = join_venture.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if request_key is null then
    raise exception 'A request key is required' using errcode = '22023';
  end if;

  -- A repeated submission from the same page returns the same member; after a lock it changes nothing.
  select m.id into member from public.memberships m
    where m.venture_id = v.id and m.request_key = join_venture.request_key and m.status = 'active';
  if member is not null then
    if v.status = 'voting' then
      people := public.party_wanted(member, party_size, cardinality(days) > 0);
      if people > public.party_room(v, member) then
        return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, member));
      end if;
      update public.memberships set party = people, updated_at = now() where id = member;
      perform public.save_availability(member, v.id, days);
    end if;
    return jsonb_build_object('outcome', 'joined', 'membership_id', member,
      'token', public.issue_member_token(member, v.id));
  end if;

  -- Signed in and already a member: this answer updates the same entry.
  if account is not null then
    select m.id into member from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active';
    if member is not null then
      if v.status <> 'voting' then
        return jsonb_build_object('outcome', 'closed');
      end if;
      people := public.party_wanted(member, party_size, cardinality(days) > 0);
      if people > public.party_room(v, member) then
        return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, member));
      end if;
      update public.memberships set party = people, updated_at = now() where id = member;
      perform public.save_availability(member, v.id, days);
      return jsonb_build_object('outcome', 'updated', 'membership_id', member);
    end if;
  end if;

  if v.max_opt_ins is null then
    return jsonb_build_object('outcome', 'not_open');
  end if;
  -- Only a date decision in voting is joined with days; fixed dates use rsvp_venture.
  if v.schedule_mode <> 'decision' or v.status <> 'voting' or (v.opt_in_by is not null and now() >= v.opt_in_by) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  spot := public.my_spot_request(v.id);
  if not public.has_room(v, spot) then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  people := public.party_wanted(null, party_size, cardinality(days) > 0);
  if people > public.party_room(v, null, spot) then
    return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, null, spot));
  end if;
  if name = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  if length(name) > 60 then
    raise exception 'A name can be at most 60 characters' using errcode = '22023';
  end if;

  insert into public.memberships (venture_id, account_id, display_name, request_key, party)
    values (v.id, account, name, join_venture.request_key, people)
    returning id into member;
  update public.spot_requests set status = 'joined', updated_at = now() where id = spot;
  perform public.save_availability(member, v.id, days);
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

create function public.rsvp_venture(group_token text, display_name text, answer text, request_key uuid, party_size integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member uuid;
  account uuid := auth.uid();
  people integer;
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
    people := public.party_wanted(member, party_size, answer = 'in');
    if people > public.party_room(v, member) then
      return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, member));
    end if;
  update public.memberships set rsvp = answer, party = people, rsvp_at = now(), updated_at = now() where id = member;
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
      people := public.party_wanted(member, party_size, answer = 'in');
      if people > public.party_room(v, member) then
        return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, member));
      end if;
    update public.memberships set rsvp = answer, party = people, rsvp_at = now(), updated_at = now() where id = member;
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
  if not public.has_room(v, spot) then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  people := public.party_wanted(null, party_size, answer = 'in');
  if people > public.party_room(v, null, spot) then
    return jsonb_build_object('outcome', 'crowded', 'room', public.party_room(v, null, spot));
  end if;
  if name = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  if length(name) > 60 then
    raise exception 'A name can be at most 60 characters' using errcode = '22023';
  end if;

  insert into public.memberships (venture_id, account_id, display_name, request_key, party, rsvp, rsvp_at, let_back_in_at)
    -- After RSVP by, let_back_in_at lets them change this answer until the start, as Let back in does.
    values (v.id, account, name, rsvp_venture.request_key, people, answer, now(), case when public.rsvp_open(v) then null else now() end)
    returning id into member;
  update public.spot_requests set status = 'joined', updated_at = now() where id = spot;
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

create or replace function public.let_back_in(membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member public.memberships%rowtype;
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
  -- They come back with everyone their answer covered.
  if public.spots_taken(v) + public.reserved_spots(v) + member.party > v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  perform public.restore_member(membership, v);
  return jsonb_build_object('outcome', 'let_in');
end;
$$;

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
  needed integer;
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
      -- Room for everyone their answer covered.
      needed := public.spots_taken(v) + public.reserved_spots(v) + (select m.party from public.memberships m where m.id = asked.membership_id);
      if needed > v.max_opt_ins then
        update public.ventures set max_opt_ins = needed where id = v.id returning * into v;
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

revoke all on function public.submit_availability(text, date[], integer), public.submit_rsvp(text, text, integer),
  public.join_venture(text, text, date[], uuid, integer), public.rsvp_venture(text, text, text, uuid, integer) from public;
grant execute on function public.submit_availability(text, date[], integer), public.submit_rsvp(text, text, integer),
  public.join_venture(text, text, date[], uuid, integer), public.rsvp_venture(text, text, text, uuid, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
