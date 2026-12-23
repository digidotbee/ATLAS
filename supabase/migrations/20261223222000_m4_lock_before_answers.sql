-- M4 part 3, follow-up (Dot, December 23, 2026; DATE-03, CREW-04): a date locked before anyone
-- answered opens like a fixed date.
--
-- A lock closes joining, because only people who answered while voting RSVP. When nobody had, that
-- left a Venture no one could ever join. Now such a lock keeps the group link open: new people
-- join with Count me in or Can't make it until RSVP by, up to Max crew opt-ins. The database
-- decides it once, at the lock, so the first person to join doesn't close it for the next.
-- Run after 20261223213000_m4_lock_this_time.sql.

alter table public.ventures add column open_after_lock boolean not null default false;

comment on column public.ventures.open_after_lock is
  'True when the date was locked before anyone answered, so new people still join by RSVP; set by ventures_lock.';

-- Reads memberships, which a Planner can't read directly, so it runs with its owner's rights.
create or replace function public.ventures_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  starts timestamptz;
  last_day date;
begin
  if tg_op = 'INSERT' then
    new.locked_at := null;
    new.open_after_lock := false;
    return new;
  end if;
  -- Only this trigger writes these two.
  new.locked_at := old.locked_at;
  new.open_after_lock := old.open_after_lock;
  if new.status = 'voting' then
    new.locked_at := null;
    new.open_after_lock := false;
  elsif old.launched_at is not null and old.status = 'voting' and new.status = 'planning'
      and new.schedule_mode = 'decision' and new.schedule_start_date is not null then
    if new.rsvp_by is not null then
      starts := (new.schedule_start_date + coalesce(new.schedule_start_time, time '00:00')) at time zone new.time_zone;
      last_day := new.schedule_start_date - 3;
      if new.rsvp_by <= now() then
        raise exception 'RSVP by has already passed' using errcode = '23514';
      end if;
      if (new.rsvp_by at time zone new.time_zone)::date > last_day
          and not (new.rsvp_by = starts and last_day < (now() at time zone new.time_zone)::date) then
        raise exception 'RSVP by can''t be later than three days before the Venture starts' using errcode = '23514';
      end if;
    end if;
    new.locked_at := now();
    -- Joins lock this row too, so no answer can slip in between the count and the lock.
    new.open_after_lock := not exists (
      select 1 from public.memberships m where m.venture_id = new.id and m.status = 'active');
  end if;
  return new;
end;
$$;

-- The invitation, open to new people after such a lock.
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
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and m.status = 'active';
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
    'mine', mine
  );
end;
$$;

-- An RSVP from the group link (M4 part 1), now also after such a lock.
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
