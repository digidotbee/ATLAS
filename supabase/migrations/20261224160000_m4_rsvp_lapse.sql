-- M4 part 4: missed RSVPs and Let back in (CREW-08, DATE-04; PRD *Date Lock-In*, D7).
--
-- When RSVP by passes, a member who never answered Count me in or Can't make it lapses: their spot
-- opens, they leave every count, the Planner sees them as Didn't respond, and their link shows the
-- departure screen. Nothing runs on a timer. Whether someone has lapsed is worked out from RSVP by
-- on every read, so it is true the moment the deadline passes, and it is written down (status
-- 'lapsed') before anything that would move that deadline, so a new date never quietly brings
-- anyone back (D7).
--
-- let_back_in() makes the entry active again with its earlier answers. Its private response access
-- was never revoked, so the person's own link works again. RSVP by has usually passed by then, so
-- they can answer until the Venture starts; if they still haven't by then, they lapse again.
-- Changing the date gives everyone in the Crew the new RSVP by. No contact details are stored.
-- Run after 20261223222000_m4_lock_before_answers.sql.

alter table public.memberships add column let_back_in_at timestamptz;

comment on column public.memberships.let_back_in_at is
  'When the Planner used Let back in after RSVP by (CREW-08); lets this member RSVP until the start.';

-- The last moment anyone could RSVP: what rsvp_closes gives with no RSVP by, so the rule for the
-- start stays in that one function.
create function public.rsvp_last_chance(v public.ventures)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
begin
  v.rsvp_by := null;
  return public.rsvp_closes(v);
end;
$$;

-- When this member's chance to RSVP ends: RSVP by, or the start once they've been let back in.
create function public.member_rsvp_closes(m public.memberships, v public.ventures)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when m.let_back_in_at is null then public.rsvp_closes(v) else public.rsvp_last_chance(v) end;
$$;

-- Didn't respond: written down already, or RSVP by has passed without an answer.
create function public.member_lapsed(m public.memberships, v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select m.status = 'lapsed' or (m.status = 'active' and m.rsvp is null
    and v.status = 'planning' and v.schedule_start_date is not null and now() >= public.member_rsvp_closes(m, v));
$$;

-- An active member who hasn't lapsed fills one spot.
create function public.takes_spot(m public.memberships, v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select m.status = 'active' and not public.member_lapsed(m, v);
$$;

create function public.member_rsvp_open(m public.memberships, v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.takes_spot(m, v) and v.status = 'planning' and v.schedule_start_date is not null
    and now() < public.member_rsvp_closes(m, v);
$$;

create function public.member_can_rsvp(member uuid, v public.ventures)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.memberships m where m.id = member and public.member_rsvp_open(m, v));
$$;

-- Writes down who has lapsed. Callers hold the Venture's row, so counts after it can use the status.
create function public.lapse_unanswered(v public.ventures)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.memberships m set status = 'lapsed', updated_at = now()
    where m.venture_id = v.id and m.status = 'active' and public.member_lapsed(m, v);
$$;

revoke all on function public.rsvp_last_chance(public.ventures), public.member_rsvp_closes(public.memberships, public.ventures),
  public.member_lapsed(public.memberships, public.ventures), public.takes_spot(public.memberships, public.ventures),
  public.member_rsvp_open(public.memberships, public.ventures), public.member_can_rsvp(uuid, public.ventures),
  public.lapse_unanswered(public.ventures) from public, anon, authenticated;

-- Before a save moves the deadline, whoever missed the old one is written down as lapsed.
create function public.ventures_lapse()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lapse_unanswered(old);
  return new;
end;
$$;

revoke all on function public.ventures_lapse() from public, anon, authenticated;

create trigger ventures_lapse
before update on public.ventures
for each row
when (old.launched_at is not null and
  (old.rsvp_by, old.status, old.time_zone, old.schedule_start_date, old.schedule_start_time)
  is distinct from (new.rsvp_by, new.status, new.time_zone, new.schedule_start_date, new.schedule_start_time))
execute function public.ventures_lapse();

-- Change the date (D7), now also ending an earlier Let back in: everyone in the Crew gets the new
-- RSVP by. Lapsed members stay lapsed.
create or replace function public.ventures_reset_rsvps()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.schedule_start_date is not null and now() >=
      (old.schedule_start_date + coalesce(old.schedule_start_time, time '00:00')) at time zone old.time_zone then
    raise exception 'The date can''t change once the Venture has started' using errcode = '23514';
  end if;
  update public.memberships
    set rsvp = null, rsvp_at = null, let_back_in_at = null, updated_at = now()
    where venture_id = new.id and (rsvp is not null or let_back_in_at is not null);
  return null;
end;
$$;

-- Let back in (CREW-08). Returns {outcome}: let_in (repeating it changes nothing), full (with
-- limit: the spot went to someone else) or started. Only the Planner can.
create function public.let_back_in(membership uuid)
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
  if active_count >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  -- While RSVP by is still ahead, after Change the date, they answer by it like everyone else.
  update public.memberships
    set status = 'active', let_back_in_at = case when public.rsvp_open(v) then null else now() end, updated_at = now()
    where id = membership;
  return jsonb_build_object('outcome', 'let_in');
end;
$$;

revoke all on function public.let_back_in(uuid) from public, anon;
grant execute on function public.let_back_in(uuid) to authenticated;

-- The invitation, counting only people who hold a spot, and saying when this account lapsed.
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
    when active_count >= v.max_opt_ins then 'full'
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
    'lapsed', lapsed
  );
end;
$$;

-- An RSVP from the group link. New here: someone let back in answers after RSVP by, and
-- {outcome: lapsed} for someone who missed it.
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

  if not public.rsvp_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  if v.max_opt_ins is null then
    return jsonb_build_object('outcome', 'not_open');
  end if;
  -- After a lock, only people who answered while voting RSVP, unless no one had.
  if v.schedule_mode <> 'fixed' and not v.open_after_lock then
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

-- A later RSVP with private response access. Returns {outcome}: updated, closed, lapsed or removed.
create or replace function public.submit_rsvp(token text, answer text)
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
  update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = access.membership_id;
  return jsonb_build_object('outcome', 'updated', 'membership_id', access.membership_id);
end;
$$;

-- A member's own entry, with whether they've lapsed and whether they can still RSVP.
create or replace function public.my_response(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', m.display_name,
      'status', case when public.member_lapsed(m, v) then 'lapsed' else m.status end,
      'rsvp', m.rsvp, 'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null, 'days',
      coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
  from public.private_access a
  join public.memberships m on m.id = a.membership_id
  join public.ventures v on v.id = m.venture_id
  where a.token_digest = public.token_digest(my_response.token) and a.purpose = 'member' and a.revoked_at is null;
$$;

-- The Planner's Crew list, now with the people who didn't respond.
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

create or replace function public.crew_counts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(v.id, (select count(*) from public.memberships m
      where m.venture_id = v.id and public.takes_spot(m, v))), '{}'::jsonb)
  from public.ventures v where v.planner_id = auth.uid();
$$;

-- The Planner still sees the photo of someone who didn't respond.
drop policy "Planners read their Crew's profile photos" on storage.objects;
create policy "Planners read their Crew's profile photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and exists (
    select 1 from public.memberships m join public.ventures v on v.id = m.venture_id
    where v.planner_id = (select auth.uid()) and m.status in ('active', 'lapsed')
      and m.account_id::text = (storage.foldername(name))[1]
  ));
