-- M4 part 1: RSVPs on a fixed date (DATE-04 for a fixed-date launch, CREW-04's join policy, PRD
-- *Group link*).
--
-- A fixed date is answered with one tap, Count me in or Can't make it, with no dates to pick. The
-- first RSVP from the group link creates one active Crew membership and takes one spot, a Can't
-- make it included, exactly as a first availability answer does; later RSVPs update the same
-- membership. RSVPs close at RSVP by, or at the start for a Venture shared before RSVP by existed,
-- enforced here in the Venture's time zone. The invitation now carries the dates and RSVP by for
-- its card, and the Planner's Crew list carries each RSVP. The lock itself, lapsing members who
-- never RSVP after one, Let back in and Change the date are later M4 parts. No contact details
-- are stored.

alter table public.memberships
  add column rsvp text check (rsvp in ('in', 'out')),
  add column rsvp_at timestamptz;

comment on column public.memberships.rsvp is
  'Count me in (in) or Can''t make it (out), for the whole fixed or locked date (DATE-04, D6); null while pending.';

-- When a dated Venture stops taking RSVPs: RSVP by, or its start when RSVP by was never set.
create function public.rsvp_closes(v public.ventures)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(v.rsvp_by,
    (v.schedule_start_date + coalesce(v.schedule_start_time, time '00:00')) at time zone v.time_zone);
$$;

-- A fixed or locked date that still takes RSVPs.
create function public.rsvp_open(v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select v.status = 'planning' and v.schedule_start_date is not null and now() < public.rsvp_closes(v);
$$;

revoke all on function public.rsvp_closes(public.ventures), public.rsvp_open(public.ventures) from public, anon, authenticated;

-- The invitation (M2 part 4), now with a fixed date's card fields and the member's own RSVP.
-- New people join a date decision while it's voting, or a fixed date until RSVP by. After a lock
-- (later in M4), only people who already answered can RSVP.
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
begin
  select * into v from public.ventures x
    where x.group_token = invitation.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  answering := public.rsvp_open(v);
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and m.status = 'active';
  state := case
    when v.max_opt_ins is null then 'not_open'
    when not (
      (v.schedule_mode = 'decision' and v.status = 'voting' and (v.opt_in_by is null or now() < v.opt_in_by))
      or (v.schedule_mode = 'fixed' and answering)
    ) then 'closed'
    when active_count >= v.max_opt_ins then 'full'
    else 'open'
  end;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  if account is not null then
    select jsonb_build_object('name', m.display_name, 'rsvp', m.rsvp, 'days',
        coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
      into mine
      from public.memberships m where m.venture_id = v.id and m.account_id = account and m.status = 'active';
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'time_zone', v.time_zone,
    'length_nights', v.length_nights,
    'opt_in_by', v.opt_in_by,
    'state', state,
    'limit', v.max_opt_ins,
    'runs', coalesce((select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
      from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb),
    'dated', case when dated then jsonb_build_object(
      'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
    'rsvp_by', case when dated then public.rsvp_closes(v) end,
    'rsvp_open', answering,
    'mine', mine
  );
end;
$$;

-- An RSVP from the group link (DATE-04, CREW-04). Returns {outcome}: joined (with membership_id
-- and token), updated (signed in, already a member), full (with limit), closed (past RSVP by, not
-- dated, or a lock new people can't join) or not_open (no Max crew opt-ins yet). An unknown or
-- unlaunched link raises 'Invitation not found'.
create function public.rsvp_venture(group_token text, display_name text, answer text, request_key uuid)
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
  if not public.rsvp_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;

  -- A repeated submission from the same page returns the same member.
  select m.id into member from public.memberships m
    where m.venture_id = v.id and m.request_key = rsvp_venture.request_key and m.status = 'active';
  if member is not null then
    update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = member;
    return jsonb_build_object('outcome', 'joined', 'membership_id', member,
      'token', public.issue_member_token(member, v.id));
  end if;

  -- Signed in and already a member: this RSVP updates the same entry.
  if account is not null then
    select m.id into member from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active';
    if member is not null then
      update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = member;
      return jsonb_build_object('outcome', 'updated', 'membership_id', member);
    end if;
  end if;

  if v.max_opt_ins is null then
    return jsonb_build_object('outcome', 'not_open');
  end if;
  -- After a lock, only people who answered while voting RSVP.
  if v.schedule_mode <> 'fixed' then
    return jsonb_build_object('outcome', 'closed');
  end if;
  select count(*) into active_count from public.memberships m
    where m.venture_id = v.id and m.status = 'active';
  if active_count >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  if name = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  if length(name) > 60 then
    raise exception 'A name can be at most 60 characters' using errcode = '22023';
  end if;

  insert into public.memberships (venture_id, account_id, display_name, request_key, rsvp, rsvp_at)
    values (v.id, account, name, rsvp_venture.request_key, answer, now())
    returning id into member;
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

-- A later RSVP with private response access. Returns {outcome}: updated, closed or removed.
create function public.submit_rsvp(token text, answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  access public.private_access%rowtype;
  v public.ventures%rowtype;
  member_status text;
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
  select m.status into member_status from public.memberships m where m.id = access.membership_id;
  if member_status <> 'active' then
    return jsonb_build_object('outcome', 'removed');
  end if;
  if not public.rsvp_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = access.membership_id;
  return jsonb_build_object('outcome', 'updated', 'membership_id', access.membership_id);
end;
$$;

revoke all on function public.rsvp_venture(text, text, text, uuid), public.submit_rsvp(text, text) from public;
grant execute on function public.rsvp_venture(text, text, text, uuid), public.submit_rsvp(text, text) to anon, authenticated;

-- A member's own entry, from their private response token, now with their RSVP.
create or replace function public.my_response(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', m.display_name, 'status', m.status, 'rsvp', m.rsvp, 'days',
      coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
  from public.private_access a
  join public.memberships m on m.id = a.membership_id
  where a.token_digest = public.token_digest(my_response.token) and a.purpose = 'member' and a.revoked_at is null;
$$;

-- The Planner's Crew list (M2 part 5), now with each member's RSVP.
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
        'days', coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d
          where d.membership_id = m.id), '[]'::jsonb)
      ) as entry
      from public.memberships m
      left join public.profiles p on p.id = m.account_id
      left join public.availability a on a.membership_id = m.id
      where m.venture_id = venture and m.status = 'active'
    ) entries
  ), '[]'::jsonb);
end;
$$;
