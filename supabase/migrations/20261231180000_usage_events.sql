-- Usage events for the R1 pilot (D15). Each says that something happened, in which Venture and when, and for an
-- answer, which entry it came from. Never a name, a number of people, an account or contact details.
--
-- NOTHING IS RECORDED YET: events are kept only between the two dates in public.pilot, which starts empty.
-- docs/pilot-measures.md says how to start it. When it ends, the cleanup Worker's next run deletes every event.
-- Spots filled is still counted from the Crew itself (spots_taken): an event holds no number of people.
--
-- Run after 20261229080000_party_size.sql. Every client before it keeps working, and a newer one works without it.
-- To take it back out: supabase/rollback/20261231180000_usage_events.sql.
begin;

-- One row at most: when the pilot starts and ends.
create table public.pilot (
  only_one boolean primary key default true check (only_one),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  constraint pilot_dates check (ends_at > starts_at)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  event text not null check (event in ('venture_shared', 'joined', 'availability_submitted', 'rsvp_submitted',
    'subscribe_tapped', 'add_to_calendar_tapped', 'reminder_tapped')),
  venture_id uuid references public.ventures (id) on delete set null,
  -- Only for an answer. A tap never says whose it was (CREW-11).
  membership_id uuid references public.memberships (id) on delete set null,
  happened_at timestamptz not null default now()
);
create index events_venture on public.events (venture_id, event, happened_at);
create index events_membership on public.events (membership_id);

alter table public.pilot enable row level security;
alter table public.events enable row level security;
revoke all on public.pilot, public.events from public, anon, authenticated, service_role;

create function public.record_event(event text, venture uuid, member uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.events (event, venture_id, membership_id)
    select record_event.event, record_event.venture, record_event.member
      from public.pilot p where now() >= p.starts_at and now() < p.ends_at;
$$;

-- What the database sees for itself -------------------------------------------------------------------------------

create function public.memberships_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.record_event('joined', new.venture_id, new.id);
  end if;
  if new.rsvp_at is not null and (tg_op = 'INSERT' or new.rsvp_at is distinct from old.rsvp_at) then
    perform public.record_event('rsvp_submitted', new.venture_id, new.id);
  end if;
  return null;
end;
$$;
create trigger memberships_events after insert or update of rsvp_at on public.memberships
  for each row execute function public.memberships_events();

create function public.availability_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.record_event('availability_submitted', (select m.venture_id from public.memberships m where m.id = new.membership_id), new.membership_id);
  return null;
end;
$$;
create trigger availability_events after insert or update on public.availability
  for each row execute function public.availability_events();

-- Sharing saves card_theme, so the first time it's set is the first share.
create function public.ventures_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.record_event('venture_shared', new.id);
  return null;
end;
$$;
create trigger ventures_events after update of card_theme on public.ventures
  for each row when (old.card_theme is null and new.card_theme is not null)
  execute function public.ventures_events();

-- A deleted entry's events keep only what happened and when, not even the Venture (docs/account-deletion.md, point 8).
create function public.memberships_forget_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.events e set venture_id = null, membership_id = null where e.membership_id = old.id;
  return old;
end;
$$;
create trigger memberships_forget_events before delete on public.memberships
  for each row execute function public.memberships_forget_events();

-- What only the page sees: Subscribe, Add to calendar and Send a reminder. It answers nothing, so it says nothing
-- about the link, and a second tap within 5 seconds isn't another.
create function public.record_tap(group_token text, event text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  venture uuid;
begin
  if event is null or event not in ('subscribe_tapped', 'add_to_calendar_tapped', 'reminder_tapped') then
    raise exception 'Not a tap ifcancan records' using errcode = '22023';
  end if;
  select v.id into venture from public.ventures v
    where v.group_token = record_tap.group_token and v.launched_at is not null and v.cancelled_at is null;
  if venture is null or exists (select 1 from public.events e where e.venture_id = venture and e.event = record_tap.event
      and e.happened_at > now() - interval '5 seconds') then
    return;
  end if;
  perform public.record_event(record_tap.event, venture);
end;
$$;

-- As in 20261229040000, and once the pilot has ended every event goes.
create or replace function public.tidy_deletions()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.cancellation_notices n where n.ends_at <= now();
  delete from public.deletions d where d.finished_at < now() - interval '1 day';
  delete from public.deletion_starts s where s.asked_at < now() - interval '1 day';
  delete from public.events e where exists (select 1 from public.pilot p where p.ends_at <= now());
  return (select jsonb_build_object('overdue', count(*), 'hours', coalesce(floor(extract(epoch from now() - min(d.accepted_at)) / 3600), 0))
    from public.deletions d where d.finished_at is null and d.accepted_at < now() - interval '24 hours');
end;
$$;

revoke all on function public.record_event(text, uuid, uuid), public.memberships_events(), public.availability_events(),
  public.ventures_events(), public.memberships_forget_events(), public.record_tap(text, text) from public, anon, authenticated, service_role;
grant execute on function public.record_tap(text, text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
