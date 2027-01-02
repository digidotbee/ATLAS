-- Do calendar and reminder taps go with more RSVPs? (D15, docs/calendar-reminders.md). Of the people in Ventures
-- whose RSVP by has passed, how many RSVPed, with and without a tap. It shows a difference, not a cause.
with settled as (
  select v.id, exists (select 1 from public.events e where e.venture_id = v.id
      and e.event in ('subscribe_tapped', 'add_to_calendar_tapped', 'reminder_tapped')) as tapped
  from public.ventures v, public.pilot p
  where v.launched_at >= p.starts_at and v.status = 'planning' and v.cancelled_at is null
    and v.schedule_start_date is not null and not public.rsvp_open(v)
)
select current_date as counted_on, g.tapped, count(distinct s.id) as ventures, count(m.id) as entries,
  count(m.rsvp) as rsvped, round(100.0 * count(m.rsvp) / nullif(count(m.id), 0), 1) as percent_rsvped
from (values (true), (false)) g (tapped)
left join settled s on s.tapped = g.tapped
left join public.memberships m on m.venture_id = s.id and m.status in ('active', 'lapsed')
group by g.tapped
order by g.tapped desc;
