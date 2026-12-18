-- M3 part 1: Invite your Crew's share panel (LAUNCH-04, LAUNCH-06, CREW-08's fixed-date deadline).
--
-- rsvp_by is the RSVP by deadline of a fixed (or, from M4, locked) date: the panel asks for it the
-- first time the Planner shares a fixed-date Venture. It defaults to seven days later and can't be
-- later than three days before the start; when the start is sooner, the start is the deadline. The
-- client enforces the three-day rule; the row only refuses a deadline after the start or without
-- dates. card_theme and card_date_format are saved when the Planner shares, so the Venture card
-- (part 2) and its preview image (part 3) are drawn the way the Planner saw them (CREW-07).
-- Lapsing members when RSVP by passes is M4. No contact details are stored.

alter table public.ventures
  add column rsvp_by timestamptz,
  add column card_theme text check (card_theme in ('storm', 'daylight')),
  add column card_date_format text check (card_date_format in ('month_first', 'day_first'));

comment on column public.ventures.rsvp_by is
  'RSVP by for a fixed or locked date (CREW-08); never after the start in the Venture time zone.';
comment on column public.ventures.card_theme is 'The Venture card''s theme, saved when the Planner shares (CREW-07).';
comment on column public.ventures.card_date_format is 'The Venture card''s date order, saved when the Planner shares (CREW-07).';

create function public.ventures_check_rsvp_by()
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
  if new.rsvp_by > ((new.schedule_start_date + coalesce(new.schedule_start_time, time '00:00')) at time zone new.time_zone) then
    raise exception 'RSVP by can''t be after the Venture starts' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger ventures_check_rsvp_by
before insert or update of rsvp_by, schedule_start_date, schedule_start_time, time_zone on public.ventures
for each row execute function public.ventures_check_rsvp_by();
