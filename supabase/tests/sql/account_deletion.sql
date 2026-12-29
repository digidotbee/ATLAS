-- Delete account and Delete my answer (CREW-14, CREW-15; docs/account-deletion.md).
-- Runs in one transaction and rolls back. Each check prints "ok - <name>" or stops the run.
begin;

create schema tests;
create function tests.ok(passed boolean, name text) returns void
language plpgsql as $$
begin
  if passed is not true then
    raise exception 'FAILED: %', name;
  end if;
  raise notice 'ok - %', name;
end;
$$;
create function tests.fails(statement text, expected_state text, name text) returns void
language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> expected_state then
      raise exception 'FAILED: % (expected error %, got %: %)', name, expected_state, sqlstate, sqlerrm;
    end if;
    raise notice 'ok - %', name;
    return;
  end;
  raise exception 'FAILED: % (the statement succeeded)', name;
end;
$$;
grant usage on schema tests to anon, authenticated, service_role;

-- Who can call what --------------------------------------------------------------------------------------------
select tests.ok(has_function_privilege('authenticated', f, 'execute') and has_function_privilege('anon', f, 'execute') = visitor, 'CREW-14 ' || f || ' is open to the right people')
  from (values ('public.start_deletion()', false), ('public.delete_account(text,text[])', false), ('public.deletion_summary(text[])', false),
    ('public.deletion_status(text)', true), ('public.delete_answer(text)', true)) x(f, visitor);
select tests.ok(bool_and(not has_function_privilege(r, f, 'execute')), 'CREW-14 nobody reaches the steps behind them')
  from unnest(array['anon', 'authenticated']) r, unnest(array['public.finish_deletion(uuid)', 'public.deletion_jobs()', 'public.deletion_files(uuid)',
    'public.delete_again(text[])', 'public.tidy_deletions()', 'public.erase_account(uuid)', 'public.erase_answer(text)', 'public.account_files(uuid)',
    'public.has_notice(text)']) f;
select tests.ok(not exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r,
    unnest(array['public.deletions', 'public.deletion_starts', 'public.cancellation_notices']) t, unnest(array['select', 'insert', 'update', 'delete']) p
  where has_table_privilege(r, t, p)), 'nobody reads or writes the records directly');

-- Maya (a) goes. Pat (b) plans other Ventures. Kai (c) stays. -------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'maya@example.test'), ('00000000-0000-4000-8000-00000000000b', 'pat@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'kai@example.test');
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya'), ('00000000-0000-4000-8000-00000000000b', 'Pat'), ('00000000-0000-4000-8000-00000000000c', 'Kai');
insert into auth.sessions (id, user_id) values
  (gen_random_uuid(), '00000000-0000-4000-8000-00000000000a'), (gen_random_uuid(), '00000000-0000-4000-8000-00000000000a'), (gen_random_uuid(), '00000000-0000-4000-8000-00000000000c');
insert into auth.audit_log_entries (id, payload) values
  (gen_random_uuid(), '{"action":"login","actor_id":"00000000-0000-4000-8000-00000000000a","actor_username":"maya@example.test"}'),
  (gen_random_uuid(), '{"action":"user_recovery_requested","actor_username":"Maya@example.test"}'),
  (gen_random_uuid(), '{"action":"login","actor_id":"00000000-0000-4000-8000-00000000000c","actor_username":"kai@example.test"}');

create function tests.as(who text, code_age interval default null) returns void
language sql as $$ select set_config('request.jwt.claims', case when who is null then '' else jsonb_build_object(
  'sub', '00000000-0000-4000-8000-00000000000' || who, 'role', 'authenticated', 'amr', case when code_age is null
    then '[{"method":"oauth","timestamp":1}]'::jsonb
    else jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now() - code_age)::bigint)) end)::text end, true); $$;
create function tests.id(n text) returns uuid language sql immutable as $$ select ('a0000000-0000-4000-8000-0000000000' || n)::uuid; $$;

-- Maya's: 01 soon, 02 choosing a date, 03 over, 04 ends today, 05 cancelled long ago and over, 06 never launched. Pat's: 11 dated, 12 cancelled later, 13 full.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, schedule_start_date, schedule_end_date, cancelled_at, planning_data) values
  (tests.id('01'), '00000000-0000-4000-8000-00000000000a', 'Cabin', 'Pacific/Honolulu', 'fixed', 'planning', now(), 8, current_date + 30, current_date + 32, null, '{}'),
  (tests.id('02'), '00000000-0000-4000-8000-00000000000a', 'Open', 'UTC', 'decision', 'voting', now(), 8, null, null, null, '{}'),
  (tests.id('03'), '00000000-0000-4000-8000-00000000000a', 'Over', 'UTC', 'fixed', 'planning', now(), 8, current_date - 9, current_date - 8, null, '{}'),
  (tests.id('04'), '00000000-0000-4000-8000-00000000000a', 'Today', 'UTC', 'fixed', 'planning', now(), 8, (now() at time zone 'UTC')::date, null, null, '{}'),
  (tests.id('05'), '00000000-0000-4000-8000-00000000000a', 'Past cancel', 'UTC', 'fixed', 'planning', now(), 8, current_date - 9, current_date - 8, now(), '{}'),
  (tests.id('06'), '00000000-0000-4000-8000-00000000000a', 'Draft', 'UTC', 'fixed', 'planning', null, 8, current_date + 9, null, null, '{}'),
  (tests.id('11'), '00000000-0000-4000-8000-00000000000b', 'Pat dinner', 'UTC', 'fixed', 'planning', now(), 8, current_date + 20, null, null,
    '{"candidates":[{"id":"70000000-0000-4000-8000-000000000001","name":"Kayak","status":"selected"}]}'),
  (tests.id('12'), '00000000-0000-4000-8000-00000000000b', 'Pat cancelled', 'UTC', 'fixed', 'planning', now(), 8, current_date + 20, null, null, '{}'),
  (tests.id('13'), '00000000-0000-4000-8000-00000000000b', 'Pat full', 'UTC', 'fixed', 'planning', now(), 1, current_date + 20, null, null, '{}');
update public.ventures set rsvp_by = now() + interval '9 days' where planner_id = '00000000-0000-4000-8000-00000000000b';
create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated, service_role;
insert into tests.saved select right(id::text, 2), group_token from public.ventures where id::text like 'a0000000%';
create function tests.val(key text) returns text language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.crew(n text) returns text
language sql security definer as $$ select coalesce(string_agg(display_name, ',' order by display_name), '') from public.memberships where venture_id = tests.id(n); $$;
create function tests.go(answers text[] default '{}') returns jsonb
language sql as $$ select public.delete_account(repeat('r', 40), answers); $$;
-- Everyone else's rows, to compare before and after.
create function tests.others() returns text
language sql security definer as $$ select md5(concat(
  (select jsonb_agg(to_jsonb(v) order by v.id) from public.ventures v where v.planner_id <> '00000000-0000-4000-8000-00000000000a' and v.id <> tests.id('13')),
  (select jsonb_agg(to_jsonb(m) order by m.id) from public.memberships m where m.display_name not in ('Maya', 'Maya guest')),
  (select jsonb_agg(to_jsonb(p) order by p.id) from public.profiles p where p.id <> '00000000-0000-4000-8000-00000000000a'),
  (select jsonb_agg(to_jsonb(a) order by a.id) from public.private_access a join public.memberships m on m.id = a.membership_id where m.display_name not in ('Maya', 'Maya guest')))); $$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Entries in Pat's Ventures: Maya and Kai logged in, a guest who is also called Maya, and one Maya gave as a guest.
set local role authenticated;
select tests.as('a');
insert into tests.saved select 'maya', public.rsvp_venture(tests.val('11'), 'Maya', 'in', gen_random_uuid()) ->> 'token';
select public.rsvp_venture(tests.val('12'), 'Maya', 'in', gen_random_uuid());
select tests.as('c');
select public.rsvp_venture(tests.val('11'), 'Kai', 'in', gen_random_uuid());
select public.rsvp_venture(tests.val('13'), 'Kai', 'in', gen_random_uuid());
reset role;
set local role anon;
select tests.as(null);
insert into tests.saved select 'other maya', public.rsvp_venture(tests.val('12'), 'Other Maya', 'in', gen_random_uuid()) ->> 'token';
insert into tests.saved select 'maya guest', public.rsvp_venture(tests.val('12'), 'Maya guest', 'in', gen_random_uuid()) ->> 'token';
insert into tests.saved select 'linda', public.rsvp_venture(tests.val('12'), 'Linda', 'in', gen_random_uuid()) ->> 'token';
reset role;
-- Maya asked for a spot in the full one, and Pat made room.
set local role authenticated;
select tests.as('a');
select public.ask_for_spot(tests.val('13'));
select tests.as('b');
select public.make_room((public.crew_spot_requests(tests.id('13')) -> 'requests' -> 0 ->> 'id')::uuid);
select tests.ok(max_opt_ins = 2, 'before: a spot is held for Maya') from public.ventures where id = tests.id('13');
reset role;
insert into public.calendar_feeds (token_digest, venture_id) values (public.token_digest('maya-calendar'), tests.id('01'));
insert into public.crew_ideas (id, venture_id, membership_id, day, name)
  select i, tests.id('11'), m.id, 0, n from public.memberships m, (values ('70000000-0000-4000-8000-000000000001'::uuid, 'Kayak'), ('70000000-0000-4000-8000-000000000002', 'Karaoke')) x (i, n)
  where m.venture_id = tests.id('11') and m.display_name = 'Maya';
update public.ventures set cancelled_at = now() where id = tests.id('12');
insert into storage.objects (bucket_id, name) values
  ('profile-photos', '00000000-0000-4000-8000-00000000000a/me.jpg'), ('profile-photos', '00000000-0000-4000-8000-00000000000c/me.jpg'),
  ('venture-photos', '00000000-0000-4000-8000-00000000000a/v/1.jpg'), ('venture-photos', '00000000-0000-4000-8000-00000000000a/v/1-full.jpg');
insert into tests.saved values ('others', tests.others());

-- What the page says first ------------------------------------------------------------------------------------------
set local role authenticated;
select tests.as('a');
select tests.ok(x - 'answers' = '{"planned": 6, "crews": 2}' and jsonb_path_query_array(x, '$.answers[*].name') = '["Maya guest"]'
    and x #>> '{answers,0,title}' = 'Pat cancelled' and x #>> '{answers,0,token}' = tests.val('maya guest'),
  'CREW-14 it says how many Ventures and Crews, and names only answers here that no account holds')
  from public.deletion_summary(array[tests.val('maya'), tests.val('maya guest'), tests.val('12'), 'nonsense', null]) x;
reset role;

-- Proving it's them ------------------------------------------------------------------------------------------------
set local role authenticated;
select tests.as('a', '0 seconds');
select tests.ok(tests.go() ->> 'outcome' = 'code', 'CREW-14 a code entered to log in, before asking to delete, isn''t enough');
select public.start_deletion();
select tests.as('a');
select tests.ok(tests.go() ->> 'outcome' = 'code', 'CREW-14 a Google login isn''t enough');
select tests.as('a', '5 minutes');
select tests.ok(tests.go() ->> 'outcome' = 'code', 'CREW-14 nor is a code from before they asked');
reset role;
update public.deletion_starts set asked_at = now() - interval '1 hour';
set local role authenticated;
select tests.as('a', '11 minutes');
select tests.ok(tests.go() ->> 'outcome' = 'code', 'CREW-14 a code runs out after 10 minutes');
select tests.as(null);
select tests.fails($$select tests.go()$$, '42501', 'CREW-14 nobody signed out deletes an account');
select tests.as('a', '1 minute');
select tests.fails($$select public.delete_account('short')$$, '22023', 'a receipt that could be guessed is refused');

-- Active Ventures first ------------------------------------------------------------------------------------------------
select tests.ok(r ->> 'outcome' = 'active' and (select string_agg(v ->> 'title', ',') from jsonb_array_elements(r -> 'ventures') v) = 'Cabin,Open,Today',
  'CREW-14 active Ventures are named and nothing is deleted: not those over, cancelled or never launched') from tests.go() r;
reset role;
select tests.ok(tests.others() = tests.val('others') and exists (select 1 from public.profiles where display_name = 'Maya')
  and not exists (select 1 from public.deletions), 'CREW-14 a refusal changes nothing');
update public.ventures set cancelled_at = now() where id in (tests.id('01'), tests.id('02'), tests.id('04'));

-- Accepted -------------------------------------------------------------------------------------------------------------
set local role authenticated;
select tests.as('a', '1 minute');
select public.check_request();
select tests.ok(tests.go(array[tests.val('maya guest'), 'not a link']) ->> 'outcome' = 'accepted', 'CREW-14 accepted with a new code');
select tests.ok(tests.go() ->> 'outcome' = 'accepted', 'CREW-14 a double tap is accepted too');
reset role;
select tests.ok(count(*) filter (where kind = 'account') = 1 and count(*) filter (where kind = 'answer') = 1, 'CREW-14 and makes one request') from public.deletions;
select tests.ok(not exists (select 1 from public.ventures where planner_id = '00000000-0000-4000-8000-00000000000a')
  and not exists (select 1 from public.profiles where display_name = 'Maya')
  and not exists (select 1 from auth.sessions where user_id = '00000000-0000-4000-8000-00000000000a'), 'CREW-14 every Venture they planned, their profile and their sessions go at once');
select tests.ok(tests.crew('11') = 'Kai' and tests.crew('12') = 'Linda,Other Maya', 'CREW-14 their entries go, in a cancelled Venture too, with the guest answer they chose and no one else''s');
select tests.ok(not exists (select 1 from public.crew_ideas) and v.planning_data::text like '%Kayak%', 'CREW-14 their ideas go, and what the Planner added stays')
  from public.ventures v where v.id = tests.id('11');
select tests.ok(max_opt_ins = 1, 'CREW-14 a spot held for them is taken back') from public.ventures where id = tests.id('13');
select tests.ok(tests.others() = tests.val('others'), 'CREW-14 everyone else''s Ventures, entries and links are the same as before');

-- The door ------------------------------------------------------------------------------------------------------------
set local role authenticated;
select tests.as('a', '1 minute');
select tests.fails($$select public.check_request()$$, 'PT401', 'CREW-14 an unexpired login is refused at once');
select tests.ok(not exists (select 1 from storage.objects), 'CREW-14 and reads no file');
select tests.fails($$insert into storage.objects (bucket_id, name) values ('profile-photos', '00000000-0000-4000-8000-00000000000a/new.jpg')$$, '42501', 'CREW-14 nor adds one');
select tests.as('c');
select public.check_request();
select tests.ok(count(*) = 1, 'someone else still reads their own file') from storage.objects;
reset role;
set local role anon;
select tests.as(null);
select public.check_request();
select tests.ok(public.deletion_status(repeat('r', 40)) = 'working' and public.deletion_status(repeat('x', 40)) is null, 'CREW-14 only the receipt says where it stands');
select tests.ok(public.my_response(tests.val('maya')) is null, 'CREW-14 their private link opens nothing');

-- What their links say ---------------------------------------------------------------------------------------------------
select tests.ok(i = '{"cancelled":true,"title":"","planner":"","time_zone":"UTC","state":"closed","runs":[],"dated":null,"venture_id":null}'
  and p ->> 'cancelled' = 'true' and p ->> 'title' = '' and p ->> 'planner' = '' and p ->> 'photo' is null and p -> 'dated' = 'null' and p -> 'runs' = '[]',
  'CREW-14 a cancelled link says only that, on the page and in the chat: ' || n)
  from unnest(array['01', '02', '04']) n, public.invitation(tests.val(n)) i, public.invite_preview(tests.val(n)) p;
select tests.ok(public.invitation(tests.val('05')) is null and public.invitation(tests.val('03')) is null and public.invitation(tests.val('06')) is null, 'CREW-14 one that was over leaves no notice');
select tests.ok(public.invitation(tests.val('11')) ->> 'title' = 'Pat dinner' and public.invitation(tests.val('12')) ->> 'title' = 'Pat cancelled', 'other links are unchanged');
reset role;
select tests.ok((select ends_at from public.cancellation_notices where token_digest = public.token_digest(tests.val('01'))) = (current_date + 33)::timestamp at time zone 'Pacific/Honolulu'
  and (select ends_at from public.cancellation_notices where token_digest = public.token_digest(tests.val('02'))) = now() + interval '30 days'
  and (select count(*) from public.cancellation_notices) = 3, 'CREW-14 until its last day ends where it happens, or 30 days without a date');

select tests.ok(not exists (select 1 from public.calendar_feeds) and public.calendar_feed(tests.val('01')) is null,
  'CREW-14 her calendars hold nothing as soon as the deletion is accepted');

-- Finishing ----------------------------------------------------------------------------------------------------------------
create temp table job as select id from public.deletions where kind = 'account';
grant select on job to service_role;
set local role service_role;
select tests.as(null);
select tests.ok(jsonb_array_length(public.deletion_jobs()) = 2 and public.deletion_jobs()::text not like '%00000000000a%', 'the Worker sees two jobs and no account ID');
select tests.ok(jsonb_array_length(public.deletion_files(id)) = 3, 'CREW-14 it finds every file in both buckets') from job;
select tests.ok(public.finish_deletion(id) ->> 'outcome' = 'files', 'CREW-14 nothing is finished while a file remains') from job;
reset role;
select tests.ok(exists (select 1 from auth.users where id = '00000000-0000-4000-8000-00000000000a') and finished_at is null, 'and the sign-in waits for them') from public.deletions where kind = 'account';
-- The Storage API's part, and something a slow save added in the meantime.
set local storage.allow_delete_query = 'true';
delete from storage.objects where name like '00000000-0000-4000-8000-00000000000a/%';
insert into public.memberships (venture_id, account_id, display_name, request_key) values (tests.id('11'), '00000000-0000-4000-8000-00000000000a', 'Maya', gen_random_uuid());
set local role service_role;
select tests.ok(public.finish_deletion(id) ->> 'outcome' = 'done' and public.finish_deletion(id) ->> 'outcome' = 'done', 'CREW-14 then it finishes, and finishing again is harmless') from job;
select public.finish_deletion((j ->> 'id')::uuid) from jsonb_array_elements(public.deletion_jobs()) j;
select tests.ok(public.deletion_jobs() = '[]', 'nothing is left to do');
reset role;
select tests.ok(public.deletion_status(repeat('r', 40)) = 'done' and (select bool_and(subject is null) from public.deletions), 'CREW-14 only now does it say deleted, and it forgets the account');

-- Every table in every schema, read whole.
do $$
declare
  t record;
  found_any boolean;
begin
  for t in select c.oid::regclass as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and n.nspname in ('public', 'auth', 'storage', 'net') loop
    execute format('select exists (select 1 from %s x where x::text ilike any (array[''%%00000000-0000-4000-8000-00000000000a%%'', ''%%maya@example.test%%'']))', t.name) into found_any;
    if found_any then
      raise exception 'FAILED: CREW-14 the account''s ID or email is still in %', t.name;
    end if;
  end loop;
  raise notice 'ok - CREW-14 the account''s ID and email are in no table';
end;
$$;
select tests.ok(count(*) = 1, 'someone else''s sign-in history stays') from auth.audit_log_entries where payload ->> 'actor_username' = 'kai@example.test';
set local role authenticated;
select tests.as('a', '1 minute');
select tests.fails($$select public.check_request()$$, 'PT401', 'CREW-14 the old login is still refused once the account is gone');
reset role;

-- Delete my answer (CREW-15) ----------------------------------------------------------------------------------------------------
set local role anon;
select tests.as(null);
select tests.ok(public.delete_answer(tests.val('other maya')) ->> 'outcome' = 'deleted' and public.delete_answer(tests.val('other maya')) ->> 'outcome' = 'gone',
  'CREW-15 a guest deletes their own answer from the private link, once, after a cancel too');
select tests.ok(public.delete_answer('') ->> 'outcome' = 'gone' and public.delete_answer(tests.val('12')) ->> 'outcome' = 'gone', 'CREW-15 a group link deletes nothing');
reset role;
select tests.ok(tests.crew('12') = 'Linda', 'CREW-15 and only theirs');

-- Tidying and the alert ------------------------------------------------------------------------------------------------------------
select tests.ok(public.tidy_deletions() = '{"overdue":0,"hours":0}', 'nothing is overdue');
update public.deletions set accepted_at = now() - interval '30 hours' where finished_at is null;
update public.cancellation_notices set ends_at = now() where token_digest = public.token_digest(tests.val('01'));
update public.deletions set finished_at = now() - interval '25 hours' where finished_at is not null;
select tests.ok(public.tidy_deletions() = '{"overdue":1,"hours":30}', 'CREW-14 a deletion open for more than a day is reported, with no one''s name');
select tests.ok((select count(*) from public.cancellation_notices) = 2 and public.invitation(tests.val('01')) is null, 'CREW-14 a notice that ended is deleted, and the link isn''t available');
select tests.ok(not exists (select 1 from public.deletions where finished_at is not null), 'finished work is forgotten after a day');

-- After a restored backup ----------------------------------------------------------------------------------------------------------------
insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000000a', 'maya@example.test');
insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Maya');
insert into public.memberships (venture_id, account_id, display_name, request_key) values (tests.id('11'), '00000000-0000-4000-8000-00000000000a', 'Maya', gen_random_uuid());
select tests.ok(public.delete_again(array[public.subject_digest('00000000-0000-4000-8000-00000000000a'), public.subject_digest(m.id), 'unknown']) = 2,
  'CREW-14 a restored account and answer are deleted again') from public.memberships m where display_name = 'Linda';
select tests.ok(tests.crew('11') = 'Kai' and tests.crew('12') = '' and jsonb_array_length(public.deletion_jobs()) = 3, 'and the Worker finishes them');

rollback;
