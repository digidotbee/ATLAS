-- Usage events by week (D15). Paste into the SQL Editor each week and save the rows: they're totals over every
-- Venture, and the events themselves are deleted when the pilot ends (docs/pilot-measures.md).
select date_trunc('week', e.happened_at at time zone 'UTC')::date as week_of, e.event, count(*) as times
from public.events e
group by 1, 2
order by 1, 2;
