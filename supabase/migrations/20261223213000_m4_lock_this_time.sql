-- M4 part 3: Lock this time (DATE-03, DATE-04, CREW-08; PRD *Date Lock-In*).
--
-- The Planner's lock is one write_venture update: the chosen dates, RSVP by and the move from
-- voting to planning commit together, and saving the same lock again changes nothing. This adds
-- what the row alone couldn't say:
--   * locked_at, set once when a date decision leaves voting, so the departure screen can tell an
--     early lock from a lock after Opt in by. Reopening voting clears it.
--   * CREW-08's rule at the lock, in the Venture's time zone: RSVP by is at least three days
--     before the start, or the start itself when that allows no day to pick, and hasn't passed.
--     A lock without RSVP by still saves, for tabs open since before this release.
--   * invitation() says why joining closed, and a Venture that filled stays full after its lock.
--   * a repeated first answer from the joining page can't change availability after the lock.
-- Every member's availability is kept, and attendance starts pending. No contact details are stored.

alter table public.ventures add column locked_at timestamptz;

comment on column public.ventures.locked_at is
  'When Lock this time moved a date decision from voting to planning (DATE-03); set by the server.';

create function public.ventures_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  starts timestamptz;
  last_day date;
begin
  if tg_op = 'INSERT' then
    new.locked_at := null;
    return new;
  end if;
  -- Only this trigger writes locked_at.
  new.locked_at := old.locked_at;
  if new.status = 'voting' then
    new.locked_at := null;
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
  end if;
  return new;
end;
$$;

create trigger ventures_lock
before insert or update on public.ventures
for each row execute function public.ventures_lock();

-- The invitation (M4 part 1), now with why joining closed: cutoff (Opt in by passed before any
-- lock), lock (an early lock) or rsvp (a fixed date's RSVP by passed).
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
    -- A date decision that filled keeps the full message, whatever closed it afterwards.
    when v.schedule_mode = 'decision' and active_count >= v.max_opt_ins then 'full'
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
    'closed_reason', case when state = 'closed' then
      case
        when v.schedule_mode = 'fixed' then 'rsvp'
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

-- The join (CREW-04), unchanged except that a repeated submission after a lock keeps the saved days.
create or replace function public.join_venture(group_token text, display_name text, days date[], request_key uuid)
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

  insert into public.memberships (venture_id, account_id, display_name, request_key)
    values (v.id, account, name, join_venture.request_key)
    returning id into member;
  perform public.save_availability(member, v.id, days);
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;
