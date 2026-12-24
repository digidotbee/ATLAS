-- Ask for a spot and Make room (CREW-04, CREW-05; PRD v0.67 *Crew opt-in and sharing*).
--
-- Someone who opens the group link of a full Venture logs in or signs up and asks for a spot. Asking
-- takes no spot. ORIVOIR emails the Planner, who also sees the request on the Plan Board and Who.
-- Make room raises Max crew opt-ins by one (only when no spot is free) and holds that spot for this
-- account, in one transaction, so nobody else with the link can take it. If the person chose to be
-- emailed, they hear then. They open the same link, logged in, and their answer takes the held spot.
--
-- Email goes from the database to Resend through pg_net, which sends only after the transaction
-- commits. The key is a Vault secret named resend_api_key, added by hand on each hosted project.
-- Until it is there nothing is sent, asking still works, and the page says the Planner can see the
-- request instead of saying they were notified. Addresses never leave the database except to Resend.
--
-- Run after 20261224160000_m4_rsvp_lapse.sql, and before the client that uses it deploys. It replaces
-- an earlier draft of itself (guests asking with a browser key), so it is safe where that one ran.

drop table if exists public.spot_requests cascade;
drop function if exists public.my_spot_request(uuid, uuid), public.ask_for_spot(text, text, uuid), public.spot_request(text, uuid),
  public.joining_open(public.ventures), public.reserved_spots(public.ventures, uuid), public.has_room(public.ventures, uuid),
  public.my_spot_request(uuid), public.send_email(uuid, text, text, text, text), public.ask_for_spot(text), public.spot_request(text),
  public.email_me_about_spot(text, boolean), public.crew_spot_requests(uuid), public.make_room(uuid), public.dismiss_spot_request(uuid);

-- Hosted and local Supabase have pg_net; the throwaway Postgres the tests can use doesn't.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end;
$$;

create table public.spot_requests (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references public.ventures (id) on delete cascade,
  account_id uuid not null references auth.users (id) on delete cascade,
  -- approved holds one spot until this person answers; joined means they did.
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'joined')),
  -- Whether Make room raised the limit for this request, so taking the spot back can lower it again.
  raised_limit boolean not null default false,
  -- Whether ORIVOIR emailed the Planner about this request.
  planner_emailed boolean not null default false,
  -- The person asked to be emailed once there's room, and whether that email was sent.
  email_me boolean not null default false,
  emailed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index spot_requests_venture on public.spot_requests (venture_id, status);
-- Asking twice from one account is one request.
create unique index spot_requests_one_per_account on public.spot_requests (venture_id, account_id)
  where status <> 'joined';

-- No one reads or writes the table directly; the functions below check who is asking.
alter table public.spot_requests enable row level security;
revoke all on public.spot_requests from public, anon, authenticated;

-- Helpers ------------------------------------------------------------------------------------------

-- Whether new people can join, spots aside: the same rule invitation, join_venture and rsvp_venture use.
create function public.joining_open(v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select v.launched_at is not null and v.max_opt_ins is not null and (
    (v.schedule_mode = 'decision' and v.status = 'voting' and (v.opt_in_by is null or now() < v.opt_in_by))
    or ((v.schedule_mode = 'fixed' or v.open_after_lock) and coalesce(public.rsvp_open(v), false)));
$$;

-- Spots held for people the Planner made room for, leaving out one request.
create function public.reserved_spots(v public.ventures, leaving_out uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.spot_requests r
    where r.venture_id = v.id and r.status = 'approved' and r.id is distinct from leaving_out;
$$;

-- Whether one more person fits: `request` is the asker's own request, whose held spot is theirs.
create function public.has_room(v public.ventures, request uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from public.memberships m where m.venture_id = v.id and public.takes_spot(m, v))
    + public.reserved_spots(v, request) < v.max_opt_ins;
$$;

-- This account's request that hasn't been used.
create function public.my_spot_request(venture uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select r.id from public.spot_requests r
    where r.venture_id = venture and r.status <> 'joined' and r.account_id = auth.uid();
$$;

-- Emails one account at its sign-in address: a line of text and a button to a page on orivoir.com.
-- Returns whether it was handed over to send. It never raises, so asking and making room can't fail
-- because of email.
create function public.send_email(account uuid, subject text, line text, button text, path text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  api_key text;
  address text;
  link text := 'https://orivoir.com' || path;
  -- Names and titles are people's own words, so they are escaped.
  safe text := replace(replace(replace(replace(line, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
begin
  select s.decrypted_secret into api_key from vault.decrypted_secrets s where s.name = 'resend_api_key';
  select u.email into address from auth.users u where u.id = send_email.account;
  if coalesce(api_key, '') = '' or coalesce(address, '') = '' then
    return false;
  end if;
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'ORIVOIR <greetings@mail.orivoir.com>',
      'to', jsonb_build_array(address),
      'subject', regexp_replace(subject, '\s+', ' ', 'g'),
      'text', line || E'\n\n' || button || ': ' || link,
      'html', '<div style="font-family:sans-serif;font-size:16px;line-height:24px;color:#1c202c"><p>' || safe
        || '</p><p><a href="' || link || '" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#1c202c;color:#ffffff;text-decoration:none">'
        || button || '</a></p></div>'));
  return true;
exception when others then
  raise warning 'Email not sent: %', sqlstate;
  return false;
end;
$$;

revoke all on function public.joining_open(public.ventures), public.reserved_spots(public.ventures, uuid),
  public.has_room(public.ventures, uuid), public.my_spot_request(uuid),
  public.send_email(uuid, text, text, text, text) from public, anon, authenticated;

-- The person asking --------------------------------------------------------------------------------

-- Asks for a spot with the account's own name, and emails the Planner the first time. Returns
-- {outcome}: asked, open (there is room for this person now, so they can just answer) or closed.
-- Asking again changes nothing, and someone the Planner passed over isn't told.
create function public.ask_for_spot(group_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  mine uuid;
  account uuid := auth.uid();
  name text;
begin
  if account is null then
    raise exception 'Log in to ask for a spot' using errcode = '42501';
  end if;
  -- Locking the row serializes this with every join and with Make room.
  select * into v from public.ventures x
    where x.group_token = ask_for_spot.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if v.planner_id = account then
    raise exception 'This is your own Venture' using errcode = '42501';
  end if;
  if not public.joining_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  mine := public.my_spot_request(v.id);
  if public.has_room(v, case when exists (select 1 from public.spot_requests r where r.id = mine and r.status = 'approved') then mine end)
    or exists (select 1 from public.memberships m
      where m.venture_id = v.id and m.account_id = account and public.takes_spot(m, v)) then
    return jsonb_build_object('outcome', 'open');
  end if;
  if mine is not null then
    return jsonb_build_object('outcome', 'asked');
  end if;
  select btrim(p.display_name) into name from public.profiles p where p.id = account;
  if coalesce(name, '') = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  -- The link can be forwarded, so a Venture holds at most 50 open requests.
  if (select count(*) from public.spot_requests r where r.venture_id = v.id and r.status = 'pending') >= 50 then
    raise exception 'Too many people are waiting for a spot' using errcode = '54000';
  end if;
  insert into public.spot_requests (venture_id, account_id, planner_emailed)
    values (v.id, account, public.send_email(v.planner_id,
      name || ' asked for a spot in ' || v.title,
      name || ' asked for a spot in ' || v.title || '. Every spot is filled. Open your Plan Board to make room.',
      'Open Plan Board', '/ventures/' || v.id || '/plan'));
  return jsonb_build_object('outcome', 'asked');
end;
$$;

-- Where this account's request stands: {status: asked or ready, notified, email_me}, or null.
create function public.spot_request(group_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('notified', r.planner_emailed, 'email_me', r.email_me, 'status',
      case when r.status = 'approved' and public.joining_open(v) and public.has_room(v, r.id) then 'ready' else 'asked' end)
  from public.ventures v
  join public.spot_requests r on r.id = public.my_spot_request(v.id)
  where v.group_token = spot_request.group_token and v.launched_at is not null;
$$;

-- Email me if there's room: this person's own choice, which they can take back.
create function public.email_me_about_spot(group_token text, wanted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.spot_requests r set email_me = coalesce(wanted, false), updated_at = now()
    from public.ventures v
    where v.group_token = email_me_about_spot.group_token and r.id = public.my_spot_request(v.id);
  if not found then
    raise exception 'Ask for a spot first' using errcode = 'P0002';
  end if;
end;
$$;

-- The Planner -------------------------------------------------------------------------------------

-- {open, requests}: whether joining is still open, and who asked, first come first.
create function public.crew_spot_requests(venture uuid)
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
    raise exception 'Only the Planner sees who asked' using errcode = '42501';
  end if;
  return jsonb_build_object('open', public.joining_open(v), 'requests', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'made', r.status = 'approved',
        'emailed', r.emailed, 'name', p.display_name) order by r.created_at, r.id)
      from public.spot_requests r join public.profiles p on p.id = r.account_id
      where r.venture_id = v.id and r.status in ('pending', 'approved')), '[]'::jsonb));
end;
$$;

-- Make room: holds a spot for this person, raising Max crew opt-ins by one unless one is free.
-- Emails the person if they chose that. Returns {outcome}: made (with limit; repeating it changes
-- nothing) or closed.
create function public.make_room(request uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  asked public.spot_requests%rowtype;
  raising boolean;
begin
  select x.* into v from public.ventures x
    where x.id = (select r.venture_id from public.spot_requests r where r.id = request) and x.planner_id = auth.uid()
    for update;
  if not found then
    raise exception 'Only the Planner can make room' using errcode = '42501';
  end if;
  select * into asked from public.spot_requests r where r.id = request;
  if asked.status in ('approved', 'joined') then
    return jsonb_build_object('outcome', 'made', 'limit', v.max_opt_ins);
  end if;
  if not public.joining_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  raising := not public.has_room(v);
  if raising then
    update public.ventures set max_opt_ins = max_opt_ins + 1 where id = v.id returning * into v;
  end if;
  update public.spot_requests set status = 'approved', raised_limit = raising, updated_at = now(),
    emailed = asked.email_me and public.send_email(asked.account_id,
      'There’s room for you in ' || v.title,
      'There’s a spot for you in ' || v.title || '. Log in and answer'
        || coalesce(' by ' || to_char(case when v.status = 'voting' then v.opt_in_by else public.rsvp_closes(v) end
          at time zone v.time_zone, 'FMDy, Mon FMDD'), '') || ' to take it.',
      'Open the invitation', '/invite/' || v.group_token)
    where id = request;
  return jsonb_build_object('outcome', 'made', 'limit', v.max_opt_ins);
end;
$$;

-- Not now, or taking back a held spot: the limit goes back down if Make room raised it, never below
-- the spots filled and held. Returns {limit}. The person isn't told.
create function public.dismiss_spot_request(request uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  asked public.spot_requests%rowtype;
begin
  select x.* into v from public.ventures x
    where x.id = (select r.venture_id from public.spot_requests r where r.id = request) and x.planner_id = auth.uid()
    for update;
  if not found then
    raise exception 'Only the Planner can answer a request' using errcode = '42501';
  end if;
  select * into asked from public.spot_requests r where r.id = request;
  if asked.status in ('pending', 'approved') then
    update public.spot_requests set status = 'declined', raised_limit = false, updated_at = now() where id = request;
    -- With this spot released, there is room exactly when the limit can come down by one.
    if asked.status = 'approved' and asked.raised_limit and v.max_opt_ins > 1 and public.has_room(v) then
      update public.ventures set max_opt_ins = max_opt_ins - 1 where id = v.id returning * into v;
    end if;
  end if;
  return jsonb_build_object('limit', v.max_opt_ins);
end;
$$;

revoke all on function public.ask_for_spot(text), public.spot_request(text), public.email_me_about_spot(text, boolean),
  public.crew_spot_requests(uuid), public.make_room(uuid), public.dismiss_spot_request(uuid) from public, anon, authenticated;
grant execute on function public.ask_for_spot(text), public.spot_request(text), public.email_me_about_spot(text, boolean),
  public.crew_spot_requests(uuid), public.make_room(uuid), public.dismiss_spot_request(uuid) to authenticated;

-- The four functions that count spots, unchanged except for held spots ---------------------------

-- The invitation, now also saying whether someone can ask, and recognizing the Planner.
create or replace function public.invitation(group_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  active_count integer;
  state text;
  planner_name text;
  mine jsonb;
  account uuid := auth.uid();
  dated boolean;
  answering boolean;
  by_rsvp boolean;
  lapsed boolean := false;
begin
  select * into v from public.ventures x
    where x.group_token = invitation.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  answering := public.rsvp_open(v);
  -- New people answer with an RSVP: a fixed date, or one locked before anyone answered.
  by_rsvp := v.schedule_mode = 'fixed' or v.open_after_lock;
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and public.takes_spot(m, v);
  state := case
    when v.max_opt_ins is null then 'not_open'
    -- A date decision that filled keeps the full message, whatever closed it afterwards.
    when not by_rsvp and active_count >= v.max_opt_ins then 'full'
    when not (
      (v.schedule_mode = 'decision' and v.status = 'voting' and (v.opt_in_by is null or now() < v.opt_in_by))
      or (by_rsvp and answering)
    ) then 'closed'
    -- A spot the Planner made for someone who asked is theirs until they answer.
    when active_count + public.reserved_spots(v) >= v.max_opt_ins then 'full'
    else 'open'
  end;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  if account is not null then
    select jsonb_build_object('name', m.display_name, 'rsvp', m.rsvp,
        'rsvp_open', public.member_rsvp_open(m, v), 'let_back_in', m.let_back_in_at is not null, 'days',
        coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
      into mine
      from public.memberships m where m.venture_id = v.id and m.account_id = account and public.takes_spot(m, v);
    -- Someone who lapsed stays lapsed until Let back in, even while new people can join (D7).
    lapsed := mine is null and exists (select 1 from public.memberships m
      where m.venture_id = v.id and m.account_id = account and public.member_lapsed(m, v));
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'time_zone', v.time_zone,
    'length_nights', v.length_nights,
    'opt_in_by', v.opt_in_by,
    'state', state,
    'closed_reason', case when state = 'closed' then
      case
        when by_rsvp then 'rsvp'
        when v.status = 'voting' or v.locked_at >= v.opt_in_by then 'cutoff'
        else 'lock'
      end end,
    'limit', v.max_opt_ins,
    'runs', coalesce((select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
      from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb),
    'dated', case when dated then jsonb_build_object(
      'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
    'rsvp_by', case when dated then public.rsvp_closes(v) end,
    'rsvp_open', answering,
    'mine', mine,
    -- Only the Planner's own account gets the Venture's ID, for Open Plan Board.
    'venture_id', case when v.planner_id = account then v.id end,
    'can_ask', state = 'full' and public.joining_open(v),
    'lapsed', lapsed
  );
end;
$$;

-- A first answer. New here: a held spot is refused to everyone but the person it's held for.
create or replace function public.join_venture(group_token text, display_name text, days date[], request_key uuid)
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
  spot uuid;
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

  -- A repeated submission from the same page returns the same member; after a lock it changes nothing.
  select m.id into member from public.memberships m
    where m.venture_id = v.id and m.request_key = join_venture.request_key and m.status = 'active';
  if member is not null then
    if v.status = 'voting' then
      perform public.save_availability(member, v.id, days);
    end if;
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
  -- Only a date decision in voting is joined with days; fixed dates use rsvp_venture.
  if v.schedule_mode <> 'decision' or v.status <> 'voting' or (v.opt_in_by is not null and now() >= v.opt_in_by) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  select count(*) into active_count from public.memberships m
    where m.venture_id = v.id and m.status = 'active';
  spot := public.my_spot_request(v.id);
  if active_count + public.reserved_spots(v, spot) >= v.max_opt_ins then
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
  update public.spot_requests set status = 'joined', updated_at = now() where id = spot;
  perform public.save_availability(member, v.id, days);
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

-- A first RSVP, with the same rule for held spots.
create or replace function public.rsvp_venture(group_token text, display_name text, answer text, request_key uuid)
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
  spot uuid;
  name text := btrim(coalesce(display_name, ''));
begin
  -- Locking the row serializes every join to this Venture, as join_venture does.
  select * into v from public.ventures x
    where x.group_token = rsvp_venture.group_token and x.launched_at is not null
    for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if request_key is null then
    raise exception 'A request key is required' using errcode = '22023';
  end if;
  if answer is null or answer not in ('in', 'out') then
    raise exception 'An RSVP is Count me in or Can''t make it' using errcode = '22023';
  end if;
  perform public.lapse_unanswered(v);

  -- A repeated submission from the same page returns the same member.
  select m.id into member from public.memberships m
    where m.venture_id = v.id and m.request_key = rsvp_venture.request_key and m.status = 'active';
  if member is not null then
    if not public.member_can_rsvp(member, v) then
      return jsonb_build_object('outcome', 'closed');
    end if;
    update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = member;
    return jsonb_build_object('outcome', 'joined', 'membership_id', member,
      'token', public.issue_member_token(member, v.id));
  end if;

  -- Signed in and already a member: this RSVP updates the same entry.
  if account is not null then
    select m.id into member from public.memberships m
      where m.venture_id = v.id and m.account_id = account and m.status = 'active';
    if member is not null then
      if not public.member_can_rsvp(member, v) then
        return jsonb_build_object('outcome', 'closed');
      end if;
      update public.memberships set rsvp = answer, rsvp_at = now(), updated_at = now() where id = member;
      return jsonb_build_object('outcome', 'updated', 'membership_id', member);
    end if;
  end if;

  -- Someone who lapsed can't join again as a new person: the Planner lets them back in.
  if exists (select 1 from public.memberships m where m.venture_id = v.id and m.status = 'lapsed'
      and (m.request_key = rsvp_venture.request_key or m.account_id = account)) then
    return jsonb_build_object('outcome', 'lapsed');
  end if;

  if not public.rsvp_open(v) then
    return jsonb_build_object('outcome', 'closed');
  end if;
  if v.max_opt_ins is null then
    return jsonb_build_object('outcome', 'not_open');
  end if;
  -- After a lock, only people who answered while voting RSVP, unless no one had.
  if v.schedule_mode <> 'fixed' and not v.open_after_lock then
    return jsonb_build_object('outcome', 'closed');
  end if;
  select count(*) into active_count from public.memberships m
    where m.venture_id = v.id and m.status = 'active';
  spot := public.my_spot_request(v.id);
  if active_count + public.reserved_spots(v, spot) >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  if name = '' then
    raise exception 'A name is required' using errcode = '22023';
  end if;
  if length(name) > 60 then
    raise exception 'A name can be at most 60 characters' using errcode = '22023';
  end if;

  insert into public.memberships (venture_id, account_id, display_name, request_key, rsvp, rsvp_at)
    values (v.id, account, name, rsvp_venture.request_key, answer, now())
    returning id into member;
  update public.spot_requests set status = 'joined', updated_at = now() where id = spot;
  return jsonb_build_object('outcome', 'joined', 'membership_id', member,
    'token', public.issue_member_token(member, v.id));
end;
$$;

-- Let back in can't take a spot held for someone who asked.
create or replace function public.let_back_in(membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  member public.memberships%rowtype;
  active_count integer;
begin
  -- Locking the Venture's row serializes this with every join.
  select x.* into v from public.ventures x
    where x.id = (select m.venture_id from public.memberships m where m.id = membership)
      and x.planner_id = auth.uid()
    for update;
  if not found then
    raise exception 'Only the Planner can let someone back in' using errcode = '42501';
  end if;
  perform public.lapse_unanswered(v);
  select * into member from public.memberships m where m.id = membership;
  if member.status = 'active' then
    return jsonb_build_object('outcome', 'let_in');
  end if;
  if member.status <> 'lapsed' then
    raise exception 'This person was removed from the Crew' using errcode = '22023';
  end if;
  if now() >= public.rsvp_last_chance(v) then
    return jsonb_build_object('outcome', 'started');
  end if;
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and m.status = 'active';
  if active_count + public.reserved_spots(v) >= v.max_opt_ins then
    return jsonb_build_object('outcome', 'full', 'limit', v.max_opt_ins);
  end if;
  -- While RSVP by is still ahead, after Change the date, they answer by it like everyone else.
  update public.memberships
    set status = 'active', let_back_in_at = case when public.rsvp_open(v) then null else now() end, updated_at = now()
    where id = membership;
  return jsonb_build_object('outcome', 'let_in');
end;
$$;
