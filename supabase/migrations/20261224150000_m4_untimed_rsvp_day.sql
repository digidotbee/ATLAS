-- M4 fix (Dot, December 24, 2026; CREW-08, DATE-04): a date with no start time takes RSVPs until
-- the end of its first day.
--
-- Such a date used to close at midnight as its day began. A Venture launched for today without a
-- time was closed from the start, so Share stayed off and its link said it had departed. A Venture
-- with a start time still closes at that time. Changing the date still stops when the day begins.
-- Safe with the client before this change: that client only sends earlier deadlines.

-- The latest moment a dated Venture can take RSVPs.
create function public.rsvp_latest(start_date date, start_time time, zone text)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (start_date + coalesce(start_time, time '23:59')) at time zone zone;
$$;

-- ventures_check_rsvp_by runs as the Planner who saves, so signed-in people may call this.
revoke all on function public.rsvp_latest(date, time, text) from public, anon;
grant execute on function public.rsvp_latest(date, time, text) to authenticated;

create or replace function public.ventures_check_rsvp_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.rsvp_by is null then
    return new;
  end if;
  if new.schedule_start_date is null then
    raise exception 'RSVP by needs a fixed or locked date' using errcode = '23514';
  end if;
  if new.rsvp_by > public.rsvp_latest(new.schedule_start_date, new.schedule_start_time, new.time_zone) then
    raise exception 'RSVP by can''t be after the Venture starts' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- When a dated Venture stops taking RSVPs: RSVP by or, when it was never set, the latest moment.
create or replace function public.rsvp_closes(v public.ventures)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(v.rsvp_by, public.rsvp_latest(v.schedule_start_date, v.schedule_start_time, v.time_zone));
$$;

-- As in 20261223222000, except for the deadline when it's too late to pick a day. Midnight still
-- passes for a tab open since before this change.
create or replace function public.ventures_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  starts timestamptz;
  closes timestamptz;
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
      closes := public.rsvp_latest(new.schedule_start_date, new.schedule_start_time, new.time_zone);
      last_day := new.schedule_start_date - 3;
      if new.rsvp_by <= now() then
        raise exception 'RSVP by has already passed' using errcode = '23514';
      end if;
      if (new.rsvp_by at time zone new.time_zone)::date > last_day
          and not (new.rsvp_by in (starts, closes) and last_day < (now() at time zone new.time_zone)::date) then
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

-- Deadlines already saved as midnight on the first day meant that day: move them to its end.
update public.ventures
  set rsvp_by = public.rsvp_latest(schedule_start_date, null, time_zone)
  where schedule_start_time is null
    and schedule_start_date >= (now() at time zone time_zone)::date
    and rsvp_by = schedule_start_date::timestamp at time zone time_zone;
