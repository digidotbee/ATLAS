-- The R1 measure (D15): spots filled out of Max crew opt-ins, across the pilot's Ventures. Target: 55%.
-- Paste into the project's SQL Editor each week and save the rows it returns: they're totals, with no names,
-- IDs or titles. It only reads, and it counts spots the way Who does (spots_taken), so people and not answers.
-- Only Ventures launched since the pilot started count (public.pilot), so earlier tests stay out.
with counted as (
  select v.max_opt_ins as available, public.spots_taken(v) as filled, not public.joining_open(v) as closed,
    (select count(*) from public.memberships m where m.venture_id = v.id and public.takes_spot(m, v)
      and (m.rsvp = 'out' or (m.rsvp is null and exists (select 1 from public.availability a where a.membership_id = m.id)
        and not exists (select 1 from public.availability_days d where d.membership_id = m.id)))) as cant_come
  from public.ventures v, public.pilot p
  where v.launched_at >= p.starts_at and v.max_opt_ins is not null
    -- Shared at least once: sharing saves card_theme.
    and (v.card_theme is not null or exists (select 1 from public.memberships m where m.venture_id = v.id))
)
select current_date as counted_on, g.ventures as which, count(c.available) as ventures,
  coalesce(sum(c.filled), 0) as spots_filled, coalesce(sum(c.available), 0) as spots_available,
  round(100.0 * sum(c.filled) / sum(c.available), 1) as percent_filled,
  coalesce(100 * sum(c.filled) >= 55 * sum(c.available), false) as meets_target,
  coalesce(sum(c.cant_come), 0) as filled_but_cant_come
from (values (1, 'closed to new answers'), (2, 'all shared so far')) g (place, ventures)
left join counted c on g.place = 2 or c.closed
group by g.place, g.ventures
order by g.place;
