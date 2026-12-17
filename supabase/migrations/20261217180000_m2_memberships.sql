-- M2 part 3: memberships, the atomic join and the group link (CREW-04, LAUNCH-04, plan 5.3, 5.4).
--
-- Each launched Venture has one group link token. Unlike private tokens it is stored as it is,
-- readable only by the Planner, because the group link is meant to be forwarded and only lets a
-- visitor answer; a digest would force a new link on every share (Dot, December 17, 2026).
-- A visitor's first answer, through join_venture, creates one active membership and saves that
-- answer in one transaction that locks the Venture row, so two people can't take the last spot.
-- It returns a private response token once; only its SHA-256 digest is stored. Later answers go
-- through submit_availability with that token. The Crew never gets direct table access.
-- No table here holds an email address or phone number; an account's email stays in auth.users.

alter table public.ventures
  add column group_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

comment on column public.ventures.group_token is
  'The group link''s token. Public by design (forwardable, answer-only); private tokens are digests.';

-- Memberships ---------------------------------------------------------------------------

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references public.ventures (id) on delete cascade,
  -- Set when the person answered signed in (required for Collaborators, later in M2).
  account_id uuid references auth.users (id) on delete set null,
  role text not null default 'attendee' check (role in ('attendee', 'collaborator')),
  display_name text not null check (display_name = btrim(display_name) and length(display_name) between 1 and 60),
  status text not null default 'active' check (status in ('active', 'removed', 'lapsed')),
  opted_in_at timestamptz not null default now(),
  -- The joining page's own key, so a repeated submission returns the same member.
  request_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memberships_request unique (venture_id, request_key)
);

create index memberships_venture on public.memberships (venture_id, status);
-- One active membership per account in a Venture.
create unique index memberships_one_per_account on public.memberships (venture_id, account_id)
  where account_id is not null and status = 'active';

-- Private response access: digests only (plan 5.3). Other purposes arrive in M7 and M8.
create table public.private_access (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references public.ventures (id) on delete cascade,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  purpose text not null default 'member' check (purpose = 'member'),
  token_digest text not null unique check (token_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Availability: one current answer per membership. No days means None of these work.
create table public.availability (
  membership_id uuid primary key references public.memberships (id) on delete cascade,
  submitted_at timestamptz not null default now()
);

create table public.availability_days (
  membership_id uuid not null references public.availability (membership_id) on delete cascade,
  day date not null,
  primary key (membership_id, day)
);

-- Helpers ---------------------------------------------------------------------------------

create function public.token_digest(token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(token, 'UTF8')), 'hex');
$$;

-- Saves an answer: replaces the member's days after checking each is a proposed day.
create function public.save_availability(member uuid, venture uuid, days date[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(coalesce(days, '{}')) d
    where not exists (
      select 1 from public.candidate_windows w
      where w.venture_id = venture and d between w.start_date and w.end_date
    )
  ) then
    raise exception 'Each day must be a proposed day' using errcode = '22023';
  end if;
  insert into public.availability (membership_id) values (member)
    on conflict (membership_id) do update set submitted_at = now();
  delete from public.availability_days a where a.membership_id = member;
  insert into public.availability_days (membership_id, day)
    select distinct member, d from unnest(coalesce(days, '{}')) d;
end;
$$;

revoke all on function public.save_availability(uuid, uuid, date[]) from public, anon, authenticated;

-- Issues a private response token and stores only its digest.
create function public.issue_member_token(member uuid, venture uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.private_access (venture_id, membership_id, token_digest)
    values (venture, member, public.token_digest(token));
  return token;
end;
$$;

revoke all on function public.issue_member_token(uuid, uuid) from public, anon, authenticated;

-- The join (CREW-04) ------------------------------------------------------------------------
-- Returns {outcome}: joined (with membership_id and token), updated (signed in, already a
-- member), full (with limit), closed (past Opt in by or no longer voting), not_open (no Max crew
-- opt-ins yet). An unknown or unlaunched link raises 'Invitation not found'.

create function public.join_venture(group_token text, display_name text, days date[], request_key uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member uuid;
  account uuid := auth.uid();
  active_count integer;
  name text := btrim(coalesce(display_name, ''));
begin
  -- Locking the row serializes every join to this Venture.
  select * into v from public.ventures x
    where x.group_token = join_venture.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if request_key is null then
    raise exception 'A request key is required' using errcode = '22023';
  end if;

  -- A repeated submission from the same page returns the same member.
  select m.id into member from public.memberships m
    where m.venture_id = v.id and m.request_key = join_venture.request_key and m.status = 'active';
  if member is not null then
    perform public.save_availability(member, v.id, days);
    return jsonb_build_object('outcome', 'joined', 'membership_id', member,
      'token', public.issue_member_token(member, v.id));
  end if;

  -- Signed in and already a member: this answer updates the same entry.
  if account is not null then
    select m.id into member from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active';
    if member is not null then
      if v.status <> 'voting' then
        return jsonb_build_object('outcome', 'closed');
      end if;
      perform public.save_availability(member, v.id, days);
      return jsonb_build_object('outcome', 'updated', 'membership_id', member);
    end if;
  end if;

  if v.max_opt_ins is null then
    return jsonb_build_object('outcome', 'not_open');
  end if;
  -- Fixed-date RSVPs arrive in M4; until then only a date decision in voting can be joined.
  if v.schedule_mode <> 'decision' or v.status <> 'voting' or (v.opt_in_by is not null and now() >= v.opt_in_by) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  select count(*) into active_count from public.memberships m
    where m.venture_id = v.id and m.status = 'active';
  if active_count >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  if name = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  if length(name) > 60 then
    raise exception 'A name can be at most 60 characters' using errcode = '22023';
  end if;

  insert into public.memberships (venture_id, account_id, display_name, request_key)
    values (v.id, account, name, join_venture.request_key)
    returning id into member;
  perform public.save_availability(member, v.id, days);
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

-- A later answer with private response access. Returns {outcome}: updated, closed or removed.
create function public.submit_availability(token text, days date[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  access public.private_access%rowtype;
  v public.ventures%rowtype;
  member_status text;
begin
  select * into access from public.private_access a
    where a.token_digest = public.token_digest(token) and a.purpose = 'member' and a.revoked_at is null;
  if not found then
    raise exception 'Response link not found' using errcode = 'P0002';
  end if;
  select * into v from public.ventures x where x.id = access.venture_id for update;
  select m.status into member_status from public.memberships m where m.id = access.membership_id;
  if member_status <> 'active' then
    return jsonb_build_object('outcome', 'removed');
  end if;
  if v.status <> 'voting' then
    return jsonb_build_object('outcome', 'closed');
  end if;
  perform public.save_availability(access.membership_id, v.id, days);
  return jsonb_build_object('outcome', 'updated', 'membership_id', access.membership_id);
end;
$$;

revoke all on function public.join_venture(text, text, date[], uuid) from public;
revoke all on function public.submit_availability(text, date[]) from public;
grant execute on function public.join_venture(text, text, date[], uuid) to anon, authenticated;
grant execute on function public.submit_availability(text, date[]) to anon, authenticated;

-- Access (plan 5.4) ---------------------------------------------------------------------------
-- The Planner reads their Crew and its answers. Guests act only through the functions above.
-- No one reads private_access directly.

alter table public.memberships enable row level security;
alter table public.private_access enable row level security;
alter table public.availability enable row level security;
alter table public.availability_days enable row level security;

revoke all on public.memberships, public.private_access, public.availability, public.availability_days
  from anon, authenticated;
grant select on public.memberships, public.availability, public.availability_days to authenticated;

create policy "Planners read their Crew" on public.memberships
  for select to authenticated using (exists (
    select 1 from public.ventures v where v.id = venture_id and v.planner_id = (select auth.uid())
  ));
create policy "Planners read their Crew's answers" on public.availability
  for select to authenticated using (exists (
    select 1 from public.memberships m join public.ventures v on v.id = m.venture_id
    where m.id = membership_id and v.planner_id = (select auth.uid())
  ));
create policy "Planners read their Crew's days" on public.availability_days
  for select to authenticated using (exists (
    select 1 from public.memberships m join public.ventures v on v.id = m.venture_id
    where m.id = membership_id and v.planner_id = (select auth.uid())
  ));
