-- Undoes 20261229060000_calendar_feeds.sql. Subscribed calendars keep the events they have but stop updating,
-- so put the client and the Worker back to the version before it first.
begin;
drop function public.calendar_feed(text);
drop function public.planner_calendar(uuid);
drop table public.calendar_feeds;
commit;
