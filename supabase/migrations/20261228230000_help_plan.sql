-- Helping plan (CREW-03, BOARD-02; PRD v0.90 *Ask to help plan*).
--
-- A member who logged in and isn't Can't make it can ask to help plan. The Planner approves them on Who,
-- which makes them a Collaborator, or picks anyone who logged in without being asked, and can take it back. A Collaborator adds ideas to a day or the Whole
-- Venture: a name and an optional web link. There is no place, so nobody types a home address here.
-- Everyone who sees the plan sees the ideas and whose they are. Only the Planner puts one in the plan.
--
-- Ideas live in their own table, so a Collaborator never writes the Planner's planning_data. When the
-- Planner adds one, the saved plan item takes the idea's ID, and that is what marks the idea as added:
-- one save, nothing to keep in step. Taking the item out of the plan brings the idea back.
--
-- Days also divide by time (Dot, December 28, 2026). An idea can say when: morning, afternoon, evening or an
-- exact time. A plan item's part of the day is its board question's `when` in planning_data; crew_plan now returns it.
--
-- Run before the client that uses it deploys. It only adds to what the live client reads.

alter table public.memberships add column help_request text check (help_request in ('asked', 'declined'));
comment on column public.memberships.help_request is
  'asked: waiting for the Planner. declined: Not now, or taken back; the member isn''t told. Null when they never asked. Whoever helps plan has role collaborator.';

create table public.crew_ideas (
  -- Made by the browser, so a repeated send is one idea.
  id uuid primary key,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  -- Counts from 0; null is the Whole Venture.
  day integer check (day between 0 and 91),
  -- A part of the day or HH:MM in the Venture's time zone; only an idea on a day has one.
  at_time text check (at_time is null or (day is not null and at_time ~ '^(morning|afternoon|evening|([01][0-9]|2[0-3]):[0-5][0-9])$')),
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  url text check (length(url) <= 2000 and url ~* '^https?://[^[:space:]]+$'),
  -- The Planner set it aside. Only its author still sees it.
  set_aside boolean not null default false,
  created_at timestamptz not null default now()
);
create index crew_ideas_venture on public.crew_ideas (venture_id, created_at);
create index crew_ideas_membership on public.crew_ideas (membership_id);

-- No one reads or writes the table directly; the functions below check who is asking.
alter table public.crew_ideas enable row level security;
revoke all on public.crew_ideas from public, anon, authenticated;

-- Helpers, internal ----------------------------------------------------------------------------------

-- Whether this member sees the plan, which is also who can ask to help and whose ideas show.
create function public.sees_plan(m public.memberships, v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(m.venture_id = v.id and public.takes_spot(m, v) and m.rsvp is distinct from 'out', false);
$$;

-- The Venture's undecided ideas, oldest first, each with its author. One left outside a new date moves
-- to the Whole Venture until the Planner decides.
create function public.open_ideas(v public.ventures)
returns table (id uuid, membership_id uuid, day integer, at_time text, name text, url text, author text, set_aside boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.membership_id, case when placed.fits then i.day end, case when placed.fits then i.at_time end,
    i.name, i.url, coalesce(nullif(btrim(p.display_name), ''), m.display_name), i.set_aside, i.created_at
  from public.crew_ideas i
    join public.memberships m on m.id = i.membership_id
    left join public.profiles p on p.id = m.account_id
    cross join lateral (select v.status <> 'planning' or v.schedule_start_date is null
      or i.day <= coalesce(v.schedule_end_date, v.schedule_start_date) - v.schedule_start_date as fits) placed
  where i.venture_id = v.id and public.sees_plan(m, v)
    and not exists (
      select 1 from jsonb_array_elements(case when jsonb_typeof(v.planning_data -> 'candidates') = 'array'
        then v.planning_data -> 'candidates' else '[]'::jsonb end) c
      where c ->> 'id' = i.id::text);
$$;

-- The signed-in account's own entry in this Venture, when it sees the plan.
create function public.my_planning_entry(v public.ventures)
returns public.memberships
language sql
stable
security definer
set search_path = ''
as $$
  select m from public.memberships m
    where m.venture_id = v.id and m.account_id = auth.uid() and m.status = 'active' and public.sees_plan(m, v);
$$;

revoke all on function public.sees_plan(public.memberships, public.ventures), public.open_ideas(public.ventures),
  public.my_planning_entry(public.ventures) from public, anon, authenticated;

-- The Crew -------------------------------------------------------------------------------------------

-- The ideas, and where this person stands: help is ask, asked or yes, or null without an account's own
-- entry. Not now still reads asked, because the member isn't told. Null for anyone who can't see the plan.
create function public.crew_ideas(group_token text, response_token text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  me public.memberships%rowtype;
begin
  select * into v from public.ventures x
    where x.group_token = crew_ideas.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  -- The same entry crew_plan chooses.
  select m.* into me from public.memberships m
    where m.venture_id = v.id and (m.account_id = auth.uid() or exists (select 1 from public.private_access a
      where a.membership_id = m.id and a.purpose = 'member' and a.revoked_at is null
        and a.token_digest = public.token_digest(crew_ideas.response_token))) and m.status = 'active'
    order by (m.account_id = auth.uid()) nulls first
    limit 1;
  if me.id is null or not public.sees_plan(me, v) then
    return null;
  end if;
  return jsonb_build_object(
    'help', case when auth.uid() is null or me.account_id is distinct from auth.uid() then null
      when me.role = 'collaborator' then 'yes'
      when me.help_request is not null then 'asked' else 'ask' end,
    'ideas', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', i.id, 'day', i.day, 'when', i.at_time, 'name', i.name, 'url', i.url,
        'by', split_part(i.author, ' ', 1),
        'mine', case when i.membership_id = me.id then true end)) order by i.created_at, i.id)
      from public.open_ideas(v) i where not i.set_aside or i.membership_id = me.id), '[]'::jsonb));
end;
$$;

-- Ask to help plan. One request per Venture; asking again changes nothing. Returns where they stand.
create function public.ask_to_help(group_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  me public.memberships%rowtype;
begin
  select * into v from public.ventures x
    where x.group_token = ask_to_help.group_token and x.launched_at is not null;
  me := public.my_planning_entry(v);
  if me.id is null then
    raise exception 'Answer the invitation, logged in, to help plan' using errcode = '42501';
  end if;
  if me.role = 'collaborator' then
    return 'yes';
  end if;
  update public.memberships m set help_request = 'asked', updated_at = now()
    where m.id = me.id and m.role = 'attendee' and m.help_request is null;
  return 'asked';
end;
$$;

create function public.add_idea(group_token text, idea uuid, day integer, at_time text, name text, url text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  me public.memberships%rowtype;
begin
  select * into v from public.ventures x
    where x.group_token = add_idea.group_token and x.launched_at is not null;
  me := public.my_planning_entry(v);
  if me.id is null then
    raise exception 'Only people who help plan can add ideas' using errcode = '42501';
  end if;
  -- Locked, so taking the approval back and the count below hold against another tab.
  select * into me from public.memberships m where m.id = me.id for update;
  if me.role <> 'collaborator' then
    raise exception 'Only people who help plan can add ideas' using errcode = '42501';
  end if;
  if exists (select 1 from public.crew_ideas i where i.id = add_idea.idea and i.membership_id = me.id) then
    return;
  end if;
  if (select count(*) from public.crew_ideas i where i.membership_id = me.id) >= 50 then
    raise exception 'That’s 50 ideas. Remove one to add another.' using errcode = '23514';
  end if;
  insert into public.crew_ideas (id, venture_id, membership_id, day, at_time, name, url)
    values (add_idea.idea, v.id, me.id, add_idea.day, nullif(add_idea.at_time, ''), btrim(add_idea.name), nullif(btrim(add_idea.url), ''));
end;
$$;

-- Takes back the account's own idea. One the Planner already added stays in the plan.
create function public.remove_idea(idea uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.crew_ideas i using public.memberships m
    where i.id = remove_idea.idea and m.id = i.membership_id and m.status = 'active' and m.account_id = auth.uid();
$$;

-- The Planner ----------------------------------------------------------------------------------------

-- Lets a member who logged in help plan, asked or not, or takes it back: Approve, Not now and Can add ideas.
-- Their ideas stay. Someone who never asked can still ask after it's taken back.
create function public.set_helps_plan(membership uuid, allowed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.memberships m set
      role = case when allowed then 'collaborator' else 'attendee' end,
      help_request = case when allowed or m.help_request is null then m.help_request else 'declined' end, updated_at = now()
    where m.id = membership and m.status = 'active' and m.account_id is not null
      and m.role in ('attendee', 'collaborator')
      and exists (select 1 from public.ventures v where v.id = m.venture_id and v.planner_id = auth.uid());
  if not found then
    raise exception 'Only the Planner can let someone who logged in help plan' using errcode = '42501';
  end if;
end;
$$;

create function public.planner_ideas(venture uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
begin
  select * into v from public.ventures x where x.id = venture and x.planner_id = auth.uid();
  if not found then
    raise exception 'Only the Planner sees these ideas' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'day', i.day, 'when', i.at_time, 'name', i.name, 'url', i.url, 'by', i.author)
      order by i.created_at, i.id) from public.open_ideas(v) i where not i.set_aside), '[]'::jsonb);
end;
$$;

-- Set aside, or undo it.
create function public.set_idea_aside(idea uuid, aside boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.crew_ideas i set set_aside = aside
    where i.id = idea and exists (select 1 from public.ventures v where v.id = i.venture_id and v.planner_id = auth.uid());
  if not found then
    raise exception 'That idea isn’t here any more' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.crew_ideas(text, text), public.ask_to_help(text), public.add_idea(text, uuid, integer, text, text, text),
  public.remove_idea(uuid), public.set_helps_plan(uuid, boolean), public.planner_ideas(uuid), public.set_idea_aside(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.crew_ideas(text, text) to anon, authenticated;
grant execute on function public.ask_to_help(text), public.add_idea(text, uuid, integer, text, text, text), public.remove_idea(uuid),
  public.set_helps_plan(uuid, boolean), public.planner_ideas(uuid), public.set_idea_aside(uuid, boolean) to authenticated;

-- The Planner's Crew list, now also saying who helps plan (yes), asked to (asked) or was told not now (declined).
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
        'help', case when m.role = 'collaborator' then 'yes' else m.help_request end,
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

-- The plan, now with each item's part of the day; otherwise as in 20261227040000.
create or replace function public.crew_plan(group_token text, response_token text default null)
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
      'time', case when i.at_time ~ '^[0-9]' then i.at_time end,
      'part', case when i.at_time !~ '^[0-9]' then i.at_time end,
      'place', i.place ->> 'place',
      'home', case when i.place ->> 'kind' = 'home' then true end)) order by i.day nulls first, i.at_time nulls last, i.position)
    into decided
  from (
    select btrim(c.item ->> 'name') as name,
      coalesce(nullif(c.item ->> 'time', ''), case when d.item ->> 'when' ~ '^(morning|afternoon|evening|([01][0-9]|2[0-3]):[0-5][0-9])$' then d.item ->> 'when' end) as at_time,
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
