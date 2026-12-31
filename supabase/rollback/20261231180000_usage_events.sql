-- Undoes 20261231180000_usage_events.sql. Every usage event is deleted; save the weekly totals first.
-- Newer clients keep working: a tap they can't record is ignored.
begin;

drop trigger memberships_events on public.memberships;
drop trigger memberships_forget_events on public.memberships;
drop trigger availability_events on public.availability;
drop trigger ventures_events on public.ventures;
drop function public.record_tap(text, text), public.memberships_events(), public.memberships_forget_events(),
  public.availability_events(), public.ventures_events(), public.record_event(text, uuid, uuid);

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
  return (select jsonb_build_object('overdue', count(*), 'hours', coalesce(floor(extract(epoch from now() - min(d.accepted_at)) / 3600), 0))
    from public.deletions d where d.finished_at is null and d.accepted_at < now() - interval '24 hours');
end;
$$;

drop table public.events, public.pilot;

commit;

notify pgrst, 'reload schema';
