-- M4: Change the date (D7, DATE-03; PRD *Changing a locked date*).
--
-- When a launched Venture's fixed or locked date changes (its first or last day, or its start or
-- end time), every RSVP goes back to pending in the same transaction as the new dates and the new
-- RSVP by. Memberships, each person's availability and a removed or lapsed status are kept. Once
-- the Venture has started its date can't change, so who came is never reset. The
-- reset follows the saved row, not a screen, so no save path skips it: the Change the date panel,
-- autosave and an older tab all go through write_venture's update. Saving the same dates again
-- changes nothing, so a double tap or a retried save resets once. A changed time zone keeps its
-- clock times and doesn't count (Edit Venture's hint). No contact details are stored.

create function public.ventures_reset_rsvps()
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
    set rsvp = null, rsvp_at = null, updated_at = now()
    where venture_id = new.id and rsvp is not null;
  return null;
end;
$$;

revoke all on function public.ventures_reset_rsvps() from public, anon, authenticated;

create trigger ventures_reset_rsvps
after update of schedule_start_date, schedule_end_date, schedule_start_time, schedule_end_time on public.ventures
for each row
when (old.launched_at is not null and
  (old.schedule_start_date, old.schedule_end_date, old.schedule_start_time, old.schedule_end_time)
  is distinct from (new.schedule_start_date, new.schedule_end_date, new.schedule_start_time, new.schedule_end_time))
execute function public.ventures_reset_rsvps();
