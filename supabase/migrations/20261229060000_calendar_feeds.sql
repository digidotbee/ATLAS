-- Calendar reminders (CREW-11) and the Planner's check-ins (CREW-12). docs/calendar-reminders.md.
-- The Worker turns calendar_feed() into the calendar a phone or computer reads at /invite/<token>/calendar.ics.
begin;

-- The Planner's own calendar addresses. Only a digest is kept, so an address can't be read back, and they go
-- with their Venture, and so with the Planner's account. The Crew's calendar uses the group link instead.
create table public.calendar_feeds (
  token_digest text primary key,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index calendar_feeds_venture on public.calendar_feeds (venture_id, created_at);
alter table public.calendar_feeds enable row level security;
revoke all on public.calendar_feeds from public, anon, authenticated, service_role;

-- A new address for this Planner's calendar. Each browser asks once and remembers it; past 20 the oldest stops.
create function public.planner_calendar(venture uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform 1 from public.ventures v
    where v.id = planner_calendar.venture and v.planner_id = auth.uid() and v.launched_at is not null for update;
  if not found then
    raise exception 'Not your Venture' using errcode = '42501';
  end if;
  delete from public.calendar_feeds f where f.token_digest in (
    select o.token_digest from public.calendar_feeds o where o.venture_id = planner_calendar.venture
      order by o.created_at desc, o.token_digest offset 19);
  insert into public.calendar_feeds (token_digest, venture_id) values (public.token_digest(token), planner_calendar.venture);
  return token;
end;
$$;
revoke all on function public.planner_calendar(uuid) from public, anon;
grant execute on function public.planner_calendar(uuid) to authenticated;

-- What a calendar may hold: the card's fields, the times and the deadlines. Never the place, the brief, the plan or
-- anyone in the Crew. Null for an address nothing answers to, which includes a deleted Venture's.
create function public.calendar_feed(feed_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  planner_name text;
  dated boolean;
  own boolean := false;
begin
  select * into v from public.ventures x where x.group_token = calendar_feed.feed_token and x.launched_at is not null;
  if not found then
    select x.* into v from public.calendar_feeds f join public.ventures x on x.id = f.venture_id
      where f.token_digest = public.token_digest(calendar_feed.feed_token) and x.launched_at is not null;
    if not found then
      return null;
    end if;
    own := true;
  end if;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  return jsonb_build_object(
    -- Names the event the same way each time, without giving the Crew the Venture's ID.
    'uid', left(public.token_digest(v.id::text), 32),
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'time_zone', v.time_zone,
    'group_token', v.group_token,
    'start', case when dated then v.schedule_start_date end,
    'end', case when dated then coalesce(v.schedule_end_date, v.schedule_start_date) end,
    'start_time', case when dated then to_char(v.schedule_start_time, 'HH24:MI') end,
    'end_time', case when dated then to_char(v.schedule_end_time, 'HH24:MI') end,
    'opt_in_by', case when not dated then v.opt_in_by end,
    'rsvp_by', case when dated then v.rsvp_by end,
    'cancelled', v.cancelled_at is not null,
    'changed_at', v.updated_at,
    -- Only the Planner's own calendar opens the Plan Board.
    'venture_id', case when own then v.id end
  );
end;
$$;
revoke all on function public.calendar_feed(text) from public;
grant execute on function public.calendar_feed(text) to anon, authenticated;

commit;
