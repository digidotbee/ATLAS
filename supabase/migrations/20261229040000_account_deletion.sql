-- Delete account and Delete my answer, the server's half (CREW-14, CREW-15; PRD v0.96 *Deleting an account*).
--
-- delete_account() accepts in one transaction: it checks a new code, refuses while a Venture is active, leaves
-- a bare notice for each cancelled Venture's links, deletes the person's rows everywhere and ends every session.
-- From then on account_open() refuses their account on every request. What's left are files and the sign-in,
-- which the cleanup Worker (src/cleanup) finishes through deletion_jobs(), deletion_files() and finish_deletion().
-- Nothing says an account is deleted before finish_deletion() has looked for what remains.
--
-- NOBODY CAN USE IT YET: the four functions a person would call are granted to no one. The migration that comes
-- with the screens grants them.
--
-- Run after 20261229020000_cancel_venture.sql. Every client before it keeps working.
-- To take it back out: supabase/rollback/20261229040000_account_deletion.sql.
begin;

-- Accepting locks the sign-in and the last step deletes from Supabase's own tables. Stop here, changing nothing, where that isn't allowed.
do $$
begin
  if not (has_table_privilege(current_user, 'auth.users', 'UPDATE')
      and has_table_privilege(current_user, 'auth.users', 'DELETE')
      and has_table_privilege(current_user, 'auth.sessions', 'DELETE')
      and has_table_privilege(current_user, 'auth.flow_state', 'DELETE')
      and has_table_privilege(current_user, 'auth.audit_log_entries', 'DELETE')) then
    raise exception 'This role can''t delete from the auth tables, so accounts could never be fully deleted';
  end if;
end;
$$;

-- What has to be remembered ------------------------------------------------------------------------------------

-- When someone last asked for a code to delete their account. Only a code entered after that counts.
create table public.deletion_starts (
  account_id uuid primary key references auth.users (id) on delete cascade,
  asked_at timestamptz not null default now()
);

-- One row for each accepted deletion. `subject` is the account, or a guest's entry; it's emptied when the work
-- is done, and the row goes a day later. No foreign key: it outlives what it names.
create table public.deletions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('account', 'answer')),
  subject uuid unique,
  -- The page that asked holds the receipt, which is how it learns the work is done after the sign-in is gone.
  receipt_digest text check (receipt_digest ~ '^[0-9a-f]{64}$'),
  accepted_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint deletions_forget check ((finished_at is null) = (subject is not null))
);
create index deletions_open on public.deletions (accepted_at) where finished_at is null;
create index deletions_receipt on public.deletions (receipt_digest);

-- What a deleted account's cancelled links still say: a scrambled link and when it stops.
create table public.cancellation_notices (
  token_digest text primary key check (token_digest ~ '^[0-9a-f]{64}$'),
  ends_at timestamptz not null
);
create index cancellation_notices_ends on public.cancellation_notices (ends_at);

alter table public.deletion_starts enable row level security;
alter table public.deletions enable row level security;
alter table public.cancellation_notices enable row level security;
revoke all on public.deletion_starts, public.deletions, public.cancellation_notices from public, anon, authenticated, service_role;

-- The door ------------------------------------------------------------------------------------------------------

-- Whether the signed-in account still exists and isn't being deleted. A login stays valid for up to an hour
-- after its account is gone, so every way in asks this.
create function public.account_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = auth.uid())
    and not exists (select 1 from public.deletions d where d.subject = auth.uid());
$$;

-- PostgREST runs this before every request for data or a function
-- (https://supabase.com/docs/guides/api/securing-your-api). Visitors who aren't signed in pass.
create function public.check_request()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.account_open() then
    raise exception 'This account was deleted.' using errcode = 'PT401';
  end if;
end;
$$;

revoke all on function public.account_open(), public.check_request() from public;
grant execute on function public.account_open() to authenticated;
grant execute on function public.check_request() to anon, authenticated, service_role;
alter role authenticator set pgrst.db_pre_request = 'public.check_request';

-- Storage doesn't run that check, so files have their own, on top of every rule they already had.
create policy "A deleted account reaches no files" on storage.objects
  as restrictive for all to authenticated
  using ((select public.account_open()))
  with check ((select public.account_open()));

-- Erasing ---------------------------------------------------------------------------------------------------------

-- Still ahead of its Crew: launched, not cancelled and not over where it happens. The same test as Cancel Venture
-- (canCancel in src/domain/cancel.ts).
create function public.venture_active(v public.ventures)
returns boolean
language sql
stable
set search_path = ''
as $$
  select v.launched_at is not null and v.cancelled_at is null and not coalesce(
    v.status = 'planning' and coalesce(v.schedule_end_date, v.schedule_start_date) < (now() at time zone v.time_zone)::date, false);
$$;

-- One person's entries in other people's Ventures. Days, private links, ideas and requests to come back go with them.
-- A spot the Planner made for them is given up the way Take back the spot does it.
create function public.erase_from_crews(account uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held record;
  v public.ventures%rowtype;
begin
  for held in select r.id, r.venture_id, r.raised_limit from public.spot_requests r
      where r.account_id = account and r.status = 'approved' order by r.venture_id loop
    select * into v from public.ventures x where x.id = held.venture_id for update;
    delete from public.spot_requests r where r.id = held.id;
    if held.raised_limit and v.max_opt_ins > 1 and public.has_room(v) then
      update public.ventures set max_opt_ins = max_opt_ins - 1 where id = v.id;
    end if;
  end loop;
  delete from public.spot_requests r where r.account_id = account;
  delete from public.memberships m where m.account_id = account;
end;
$$;

-- Every row that belongs to an account, apart from its sign-in. Safe to run again.
create function public.erase_account(account uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Links to a cancelled Venture keep saying so until its last day ends, or for 30 days with no date.
  insert into public.cancellation_notices (token_digest, ends_at)
    select public.token_digest(e.group_token), e.ends_at from (
      select v.group_token, case when v.status = 'planning' and v.schedule_start_date is not null
          then (coalesce(v.schedule_end_date, v.schedule_start_date) + 1)::timestamp at time zone v.time_zone
          else now() + interval '30 days' end as ends_at
        from public.ventures v
        where v.planner_id = account and v.launched_at is not null and v.cancelled_at is not null) e
      where e.ends_at > now()
    on conflict (token_digest) do nothing;
  delete from public.ventures v where v.planner_id = account;
  perform public.erase_from_crews(account);
  delete from public.profiles p where p.id = account;
end;
$$;

-- One guest's entry, by the private link that opens it. The restore list needs to hear of it, so it's a job too.
create function public.erase_answer(token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry uuid;
begin
  delete from public.memberships m using public.private_access a
    where a.token_digest = public.token_digest(erase_answer.token) and a.purpose = 'member' and a.revoked_at is null
      and m.id = a.membership_id
    returning m.id into entry;
  if entry is null then
    return false;
  end if;
  insert into public.deletions (kind, subject) values ('answer', entry) on conflict (subject) do nothing;
  return true;
end;
$$;

-- What a person calls ----------------------------------------------------------------------------------------------

-- Before the code is sent, so a code from logging in doesn't count.
create function public.start_deletion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in to delete your account' using errcode = '42501';
  end if;
  insert into public.deletion_starts (account_id) values (auth.uid())
    on conflict (account_id) do update set asked_at = now();
end;
$$;

-- Returns {outcome}: accepted; code, when a new one is needed; or active, with the Ventures to cancel first.
-- `receipt` is a random string the page makes and keeps. `answers` are private links this browser holds from
-- answering without logging in, which the person chose to delete too.
create function public.delete_account(receipt text, answers text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  entered timestamptz;
  asked timestamptz;
  active jsonb;
  answer text;
begin
  if account is null then
    raise exception 'Log in to delete your account' using errcode = '42501';
  end if;
  if coalesce(length(receipt), 0) < 32 then
    raise exception 'A receipt is required' using errcode = '22023';
  end if;
  -- Holds off anything else this account is saving, and makes a double tap wait for the first.
  perform 1 from auth.users u where u.id = account for update;
  if not found or exists (select 1 from public.deletions d where d.subject = account) then
    return jsonb_build_object('outcome', 'accepted');
  end if;

  -- When this login last proved it holds the email address
  -- (`amr`, https://supabase.com/docs/guides/auth/jwt-fields). Logging in with Google isn't a code.
  select max(to_timestamp((a ->> 'timestamp')::double precision)) into entered
    from jsonb_array_elements(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr', '[]'::jsonb)) a
    where a ->> 'method' = 'otp';
  select s.asked_at into asked from public.deletion_starts s where s.account_id = account;
  -- The login's clock counts whole seconds.
  if entered is null or asked is null or entered < date_trunc('second', asked) or entered < now() - interval '10 minutes' then
    return jsonb_build_object('outcome', 'code');
  end if;

  -- Locked, so none can change between this check and the deletion.
  perform 1 from public.ventures v where v.planner_id = account order by v.id for update;
  select jsonb_agg(jsonb_build_object('id', v.id, 'title', v.title) order by v.title, v.id) into active
    from public.ventures v where v.planner_id = account and public.venture_active(v);
  if active is not null then
    return jsonb_build_object('outcome', 'active', 'ventures', active);
  end if;

  insert into public.deletions (kind, subject, receipt_digest) values ('account', account, public.token_digest(receipt));
  foreach answer in array coalesce(answers, '{}') loop
    perform public.erase_answer(answer);
  end loop;
  perform public.erase_account(account);
  delete from public.deletion_starts s where s.account_id = account;
  delete from auth.sessions s where s.user_id = account;
  return jsonb_build_object('outcome', 'accepted');
end;
$$;

-- Where a deletion stands, for whoever holds its receipt: working, late after 15 minutes, done, or null.
create function public.deletion_status(receipt text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when d.finished_at is not null then 'done' when d.accepted_at < now() - interval '15 minutes' then 'late' else 'working' end
    from public.deletions d where d.kind = 'account' and d.receipt_digest = public.token_digest(receipt);
$$;

-- Delete my answer, for a guest with their private link: after a lock, a cancel or the end too. {outcome}: deleted, or
-- gone when there's nothing left behind the link, as on a second tap.
create function public.delete_answer(token text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object('outcome', case when public.erase_answer(delete_answer.token) then 'deleted' else 'gone' end);
$$;

-- What the cleanup Worker calls, with its own secret key --------------------------------------------------------------

-- The name kept outside the database so a restored backup can be cleaned again: the ID, scrambled.
create function public.subject_digest(subject uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select public.token_digest(subject::text);
$$;

-- Unfinished work, oldest first: [{id, kind, digest}].
create function public.deletion_jobs()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'kind', j.kind, 'digest', public.subject_digest(j.subject)) order by j.accepted_at, j.id), '[]'::jsonb)
    from (select * from public.deletions d where d.finished_at is null order by d.accepted_at, d.id limit 20) j;
$$;

-- An account's files, up to 1,000 at a time, in every bucket, including one added later: each account has its own folder.
-- They're deleted through the Storage API, because deleting these rows would leave the files.
create function public.account_files(account uuid)
returns table (bucket text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  -- "0" follows "/", so this is everything in the folder, read from the index.
  select o.bucket_id, o.name from storage.buckets b join storage.objects o on o.bucket_id = b.id
    where o.name collate "C" >= account::text || '/' and o.name collate "C" < account::text || '0'
    limit 1000;
$$;

create function public.deletion_files(job uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('bucket', f.bucket, 'name', f.name)), '[]'::jsonb)
    from public.deletions d, lateral public.account_files(d.subject) f
    where d.id = deletion_files.job and d.kind = 'account' and d.finished_at is null;
$$;

-- The last step, all or nothing: anything saved while the deletion was being accepted, then the sign-in and its
-- history, then a look for what's left. Returns {outcome}: done, or files while any remain.
create function public.finish_deletion(job uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deletions%rowtype;
  address text;
  left_behind text;
  owner record;
  found_any boolean;
begin
  select * into d from public.deletions x where x.id = finish_deletion.job for update;
  if not found or d.finished_at is not null then
    return jsonb_build_object('outcome', 'done');
  end if;
  if d.kind = 'account' then
    if exists (select 1 from public.account_files(d.subject)) then
      return jsonb_build_object('outcome', 'files');
    end if;
    select u.email into address from auth.users u where u.id = d.subject for update;
    perform public.erase_account(d.subject);
    delete from auth.flow_state f where f.user_id = d.subject;
    delete from auth.users u where u.id = d.subject;
    -- Supabase's record of sign-ins keeps the address (https://supabase.com/docs/guides/auth/audit-logs).
    delete from auth.audit_log_entries l where l.payload::text like '%' || d.subject || '%'
      or lower(l.payload ->> 'actor_username') = lower(address);

    -- Every column that points at an account, in tables added later too.
    for owner in
      select c.conrelid::regclass as held_in, a.attname as col from pg_catalog.pg_constraint c
        join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
        where c.contype = 'f' and c.confrelid = 'auth.users'::regclass
    loop
      execute format('select exists (select 1 from %s where %I = $1)', owner.held_in, owner.col) into found_any using d.subject;
      if found_any then
        left_behind := concat_ws(', ', left_behind, owner.held_in::text);
      end if;
    end loop;
    if exists (select 1 from auth.users u where u.id = d.subject) or exists (select 1 from public.account_files(d.subject)) then
      left_behind := concat_ws(', ', left_behind, 'the sign-in or a file');
    end if;
    if left_behind is not null then
      raise exception 'Not finished: something is left in %', left_behind;
    end if;
  elsif exists (select 1 from public.memberships m where m.id = d.subject) then
    raise exception 'Not finished: the answer is still there';
  end if;
  update public.deletions x set finished_at = now(), subject = null where x.id = d.id;
  return jsonb_build_object('outcome', 'done');
end;
$$;

-- Clears notices that ended, finished work after a day and codes nobody used. Returns what's overdue for the alert:
-- how many deletions have waited more than 24 hours, and the longest wait in hours.
create function public.tidy_deletions()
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

-- After a backup is restored, before anyone can use it: deletes again whatever the restore list names.
-- Returns how many it found. Files and sign-ins follow through the Worker.
create function public.delete_again(digests text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  back record;
  found_count integer := 0;
begin
  for back in select u.id from auth.users u where public.subject_digest(u.id) = any (digests) loop
    insert into public.deletions (kind, subject) values ('account', back.id) on conflict (subject) do nothing;
    perform public.erase_account(back.id);
    delete from auth.sessions s where s.user_id = back.id;
    found_count := found_count + 1;
  end loop;
  for back in select m.id from public.memberships m where public.subject_digest(m.id) = any (digests) loop
    delete from public.memberships m where m.id = back.id;
    insert into public.deletions (kind, subject) values ('answer', back.id) on conflict (subject) do nothing;
    found_count := found_count + 1;
  end loop;
  return found_count;
end;
$$;

revoke all on function public.venture_active(public.ventures), public.erase_from_crews(uuid), public.erase_account(uuid), public.erase_answer(text),
  public.start_deletion(), public.delete_account(text, text[]), public.deletion_status(text), public.delete_answer(text),
  public.subject_digest(uuid), public.deletion_jobs(), public.account_files(uuid), public.deletion_files(uuid), public.finish_deletion(uuid),
  public.tidy_deletions(), public.delete_again(text[]) from public, anon, authenticated, service_role;
grant execute on function public.deletion_jobs(), public.deletion_files(uuid), public.finish_deletion(uuid),
  public.tidy_deletions(), public.delete_again(text[]) to service_role;

-- What the links say ---------------------------------------------------------------------------------------------------

create function public.has_notice(group_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.cancellation_notices n
    where n.token_digest = public.token_digest(has_notice.group_token) and n.ends_at > now());
$$;

revoke all on function public.has_notice(text) from public, anon, authenticated, service_role;

-- As in 20261229020000, except that a link whose Venture is gone answers with the bare notice while there is one.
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
    -- The Venture went with its Planner's account.
    return case when public.has_notice(invitation.group_token) then jsonb_build_object('cancelled', true, 'title', '', 'planner', '',
      'time_zone', 'UTC', 'state', 'closed', 'runs', '[]'::jsonb, 'dated', null, 'venture_id', null) end;
  end if;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  if v.cancelled_at is not null then
    select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
    return jsonb_build_object(
      'cancelled', true,
      'title', v.title,
      'planner', coalesce(planner_name, ''),
      'time_zone', v.time_zone,
      'state', 'closed',
      'runs', case when dated then '[]'::jsonb else coalesce(
        (select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
          from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb) end,
      'dated', case when dated then jsonb_build_object(
        'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
      'venture_id', case when v.planner_id = account then v.id end);
  end if;
  answering := public.rsvp_open(v);
  -- Once there's a date, new people answer with an RSVP, whether it was fixed or locked.
  by_rsvp := v.schedule_mode = 'fixed' or dated;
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
      case when by_rsvp then 'rsvp' else 'cutoff' end end,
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
    'can_ask', state in ('full', 'closed') and public.asking_open(v),
    'lapsed', lapsed,
    -- Someone who missed RSVP by can ask to come back until the Venture starts (CREW-08).
    'can_ask_back', dated and now() < public.rsvp_last_chance(v)
  );
end;
$$;

create or replace function public.invite_preview(group_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  planner_name text;
  availability jsonb;
  dated boolean;
begin
  select * into v from public.ventures x
    where x.group_token = invite_preview.group_token and x.launched_at is not null;
  if not found then
    -- The Venture went with its Planner's account.
    return case when public.has_notice(invite_preview.group_token) then jsonb_build_object('cancelled', true, 'title', '', 'planner', '',
      'dated', null, 'availability', null, 'runs', '[]'::jsonb, 'deadline', null, 'photo', null, 'theme', 'storm', 'date_order', 'month_first') end;
  end if;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  if v.cancelled_at is not null then
    return jsonb_build_object('cancelled', true, 'title', v.title, 'planner', coalesce(planner_name, ''), 'dated', null,
      'availability', null, 'runs', '[]'::jsonb, 'deadline', null, 'photo', null,
      'theme', coalesce(v.card_theme, 'storm'), 'date_order', coalesce(v.card_date_format, 'month_first'));
  end if;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  if not dated then
    availability := jsonb_strip_nulls(jsonb_build_object(
      'proposedRanges', v.planning_data -> 'availability' -> 'proposedRanges',
      'struckDays', v.planning_data -> 'availability' -> 'struckDays'
    ));
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'dated', case when dated then jsonb_build_object(
      'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
    'availability', availability,
    -- Proposals saved before proposedRanges existed fall back to the chronological runs.
    'runs', case when dated then '[]'::jsonb else coalesce(
      (select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
        from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb) end,
    'deadline', to_char(
      case when dated then v.rsvp_by else v.opt_in_by end at time zone v.time_zone, 'YYYY-MM-DD'),
    'photo', v.photo_path,
    'theme', coalesce(v.card_theme, 'storm'),
    'date_order', coalesce(v.card_date_format, 'month_first')
  );
end;
$$;

commit;

-- Tells the running API about the new check and functions.
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
