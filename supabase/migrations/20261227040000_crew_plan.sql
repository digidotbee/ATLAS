-- The Crew's plan (CREW-01, D6; PRD v0.87 *Crew opt-in and sharing*).
--
-- crew_plan() returns what the Planner has decided, read only, to someone who has answered this
-- Venture's invitation and isn't Can't make it. It returns nothing else from planning_data: no
-- undecided idea, cost, link, note on an item, travel the Planner keeps private, nobody else's answer,
-- and not the Venture's own place. Each item's place comes from crew_place (20261227030000), which gives
-- a home's address only to members the Planner approved.
-- keep_response() links a guest's entry to the account they log in with, so their answer and the plan
-- open on any device.
-- Run after 20261227030000_home_addresses.sql, and before the client that uses it deploys. The client before it keeps working.

create function public.crew_plan(group_token text, response_token text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  me public.memberships%rowtype;
  account uuid := auth.uid();
  last_day integer;
  decided jsonb;
  bring jsonb;
  shared boolean;
begin
  select * into v from public.ventures x
    where x.group_token = crew_plan.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  -- The private link this browser holds names the entry the page shows; otherwise the account's own.
  select m.* into me from public.memberships m
    where m.venture_id = v.id and (m.account_id = account or exists (select 1 from public.private_access a
      where a.membership_id = m.id and a.purpose = 'member' and a.revoked_at is null
        and a.token_digest = public.token_digest(crew_plan.response_token))) and m.status = 'active'
    order by (m.account_id = account) nulls first
    limit 1;
  if me.id is null or not public.takes_spot(me, v) or me.rsvp = 'out' then
    return null;
  end if;

  -- With a date, an item left outside it is still the Planner's to move, so it isn't in the plan yet.
  if v.status = 'planning' and v.schedule_start_date is not null then
    last_day := coalesce(v.schedule_end_date, v.schedule_start_date) - v.schedule_start_date;
  end if;

  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'day', i.day,
      'name', i.name,
      'time', i.at_time,
      'place', i.place ->> 'place',
      'home', case when i.place ->> 'kind' = 'home' then true end)) order by i.day nulls first, i.at_time nulls last, i.position)
    into decided
  from (
    select btrim(c.item ->> 'name') as name,
      nullif(c.item ->> 'time', '') as at_time,
      public.crew_place(c.item, me, v) as place,
      case when jsonb_typeof(coalesce(d.item, c.item) -> 'day') = 'number' then (coalesce(d.item, c.item) ->> 'day')::numeric::integer end as day,
      c.position
    from jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'candidates') = 'array'
        then v.planning_data -> 'candidates' else '[]'::jsonb end) with ordinality c (item, position)
      left join jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'decisions') = 'array'
        then v.planning_data -> 'decisions' else '[]'::jsonb end) d (item) on d.item ->> 'id' = c.item ->> 'decisionId'
    where c.item ->> 'status' = 'selected'
      -- Travel is the Planner's own unless they asked the Crew about it (isPrivateTravel in board.ts).
      and (coalesce(d.item, c.item) ->> 'category' not in ('flights', 'transport')
        or coalesce(d.item -> 'boardQuestion' = 'true'::jsonb, false))
  ) i
  where i.name <> '' and (i.day is null or last_day is null or i.day <= last_day);

  -- What to bring, without who is bringing it.
  select jsonb_agg(jsonb_build_object('name', btrim(g.item ->> 'name'), 'quantity', g.item -> 'quantity') order by g.position)
    into bring
  from jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'gear') = 'array'
      then v.planning_data -> 'gear' else '[]'::jsonb end) with ordinality g (item, position);

  shared := coalesce(v.planning_data -> 'briefShared' = 'true'::jsonb, false);
  return jsonb_build_object(
    'items', coalesce(decided, '[]'::jsonb),
    'bring', coalesce(bring, '[]'::jsonb),
    'feel', case when shared then coalesce(btrim(v.planning_data #>> '{answers,purpose}'), '') else '' end,
    'avoid', case when shared then coalesce(btrim(v.planning_data #>> '{answers,avoid}'), '') else '' end,
    'notes', case when shared then coalesce(btrim(v.planning_data ->> 'notes'), '') else '' end);
end;
$$;

-- Links the guest's entry this private token opens to the signed-in account. Returns {outcome}: kept;
-- answered when this account already has its own entry here; or gone when the entry isn't theirs to take.
create function public.keep_response(group_token text, response_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  entry public.memberships%rowtype;
  account uuid := auth.uid();
begin
  if account is null then
    raise exception 'Log in to keep this plan' using errcode = '42501';
  end if;
  -- Locking the row serializes this with every join, so an account never gets two entries.
  select * into v from public.ventures x
    where x.group_token = keep_response.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  select m.* into entry from public.memberships m
    join public.private_access a on a.membership_id = m.id
    where m.venture_id = v.id and m.status = 'active' and a.purpose = 'member' and a.revoked_at is null
      and a.token_digest = public.token_digest(keep_response.response_token);
  if entry.id is null or v.planner_id = account then
    return jsonb_build_object('outcome', 'gone');
  end if;
  if entry.account_id = account then
    return jsonb_build_object('outcome', 'kept');
  end if;
  if entry.account_id is not null then
    return jsonb_build_object('outcome', 'gone');
  end if;
  if exists (select 1 from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active') then
    return jsonb_build_object('outcome', 'answered');
  end if;
  update public.memberships set account_id = account, updated_at = now() where id = entry.id;
  return jsonb_build_object('outcome', 'kept');
end;
$$;

revoke all on function public.crew_plan(text, text), public.keep_response(text, text) from public, anon, authenticated;
grant execute on function public.crew_plan(text, text) to anon, authenticated;
grant execute on function public.keep_response(text, text) to authenticated;
