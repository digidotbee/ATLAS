-- Home addresses (BOARD-06, CREW-05, PRD v0.86).
--
-- A place on the Plan Board can be someone's home, and anyone holding a forwarded group link can
-- answer. So a home's address reaches only the members the Planner approves on Who, one by one.
-- An option records its kind of place in planning_data as placeKind: public or home. One nobody has
-- marked may be a home, so it reaches no member. crew_place is the one place this rule lives: every
-- read that gives the Crew an option must take its place from here, never from planning_data.
--
-- Run before the client that uses it deploys. The live client keeps working once it runs.

alter table public.memberships add column sees_homes boolean not null default false;

comment on column public.memberships.sees_homes is
  'The Planner approved this member to see home addresses in this Venture. A new membership starts without it.';

-- The place in one saved option, as this member may see it: {kind, place}, where place is null for a
-- home they aren't approved for, or null when there is no place to speak of. Internal.
create function public.crew_place(option jsonb, m public.memberships, v public.ventures)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when m.venture_id is distinct from v.id or public.takes_spot(m, v) is not true then null
    when coalesce(btrim(option ->> 'location'), '') = '' then null
    when option ->> 'placeKind' = 'public' then
      jsonb_build_object('kind', 'public', 'place', btrim(option ->> 'location'))
    when option ->> 'placeKind' = 'home' then
      jsonb_build_object('kind', 'home', 'place',
        case when m.sees_homes and m.rsvp is distinct from 'out' then btrim(option ->> 'location') end)
  end;
$$;

revoke all on function public.crew_place(jsonb, public.memberships, public.ventures) from public, anon, authenticated;

-- Approves one member to see home addresses, or takes it back. Only the Planner can.
create function public.set_sees_homes(membership uuid, allowed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.memberships m set sees_homes = allowed, updated_at = now()
    where m.id = membership and m.status = 'active'
      and exists (select 1 from public.ventures v where v.id = m.venture_id and v.planner_id = auth.uid());
  if not found then
    raise exception 'Only the Planner can share a home address, with someone in the Crew' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.set_sees_homes(uuid, boolean) from public, anon;
grant execute on function public.set_sees_homes(uuid, boolean) to authenticated;

-- The Planner's Crew list, now saying who may see home addresses.
create or replace function public.crew_roster(venture uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.ventures v where v.id = venture and v.planner_id = auth.uid()) then
    raise exception 'Only the Planner sees the Crew' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(entry order by (entry->>'logged_in')::boolean desc, entry->>'opted_in_at', entry->>'id')
    from (
      select jsonb_build_object(
        'id', m.id,
        'name', coalesce(nullif(btrim(p.display_name), ''), m.display_name),
        'logged_in', m.account_id is not null,
        'photo_path', p.photo_path,
        'opted_in_at', m.opted_in_at,
        'answered', a.membership_id is not null,
        'rsvp', m.rsvp,
        'lapsed', public.member_lapsed(m, v),
        'let_back_in', m.let_back_in_at is not null,
        'sees_homes', m.sees_homes,
        'days', coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d
          where d.membership_id = m.id), '[]'::jsonb)
      ) as entry
      from public.memberships m
      join public.ventures v on v.id = m.venture_id
      left join public.profiles p on p.id = m.account_id
      left join public.availability a on a.membership_id = m.id
      where m.venture_id = venture and m.status in ('active', 'lapsed')
    ) entries
  ), '[]'::jsonb);
end;
$$;
