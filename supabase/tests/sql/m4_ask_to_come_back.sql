-- Ask to come back and notices in the app (CREW-04, CREW-05, CREW-08, PRD v0.68).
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

grant usage on schema tests to anon, authenticated;

create table tests.saved (name text primary key, value text);
grant all on tests.saved to anon, authenticated;

insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000000' || c)::uuid, c || '@example.test' from unnest(array['a','b','c','d','e']) c;
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez'), ('00000000-0000-4000-8000-00000000000b', 'Rob'),
  ('00000000-0000-4000-8000-00000000000c', 'Cora Bell'), ('00000000-0000-4000-8000-00000000000d', 'Linda Ruiz'),
  ('00000000-0000-4000-8000-00000000000e', 'Omar');

-- Three people answer while voting. The date locks, Ben RSVPs, and RSVP by passes on a one-spot Venture.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles',
      'decision', 'voting', now(), 3, now() + interval '3 days', '{}');
insert into tests.saved select 'v1', group_token from public.ventures where id = '90000000-0000-4000-8000-000000000001';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date) values ('90000000-0000-4000-8000-000000000001',
  (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34);

create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.request(who text) returns uuid
language sql security definer as $$ select r.id from public.spot_requests r join public.profiles p on p.id = r.account_id
  where p.display_name like who || '%' order by r.created_at desc, r.status = 'joined' limit 1; $$;
create function tests.spot_limit(n integer) returns integer
language sql security definer as $$ select max_opt_ins from public.ventures where id = ('90000000-0000-4000-8000-00000000000' || n)::uuid; $$;
-- Signs in as the account ending in this letter, or out with null.
create function tests.as(who text) returns void
language sql as $$ select set_config('request.jwt.claims', case when who is null then ''
  else '{"sub":"00000000-0000-4000-8000-00000000000' || who || '","role":"authenticated"}' end, true); $$;
-- Emails waiting for pg_net to send, newest first. They go only once a transaction commits.
create function tests.emails() returns setof jsonb
language sql security definer as $$ select convert_from(q.body, 'UTF8')::jsonb from net.http_request_queue q
  where q.url = 'https://api.resend.com/emails' order by q.id desc; $$;
create function tests.email_count() returns integer
language sql security definer as $$ select count(*)::integer from tests.emails(); $$;
create function tests.requests(n integer) returns jsonb
language sql as $$ select public.crew_spot_requests(('90000000-0000-4000-8000-00000000000' || n)::uuid); $$;
-- A stand-in key: the transaction rolls back, so nothing is ever sent.
delete from vault.secrets where name = 'resend_api_key';
select vault.create_secret('test-key', 'resend_api_key');
grant execute on all functions in schema tests to anon, authenticated;

create function tests.member(who text) returns jsonb
language sql security definer as $$ select to_jsonb(m) from public.memberships m where m.display_name = who and m.venture_id = '90000000-0000-4000-8000-000000000001'; $$;
grant execute on function tests.member(text) to anon, authenticated;

set local role anon;
select tests.as(null);
insert into tests.saved select who, public.join_venture(tests.val('v1'), who, array[current_date + 31], gen_random_uuid()) ->> 'token'
  from unnest(array['Linda', 'Ben']) who;
set local role authenticated;
select tests.as('c');
select public.join_venture(tests.val('v1'), 'Cora', array[current_date + 32], gen_random_uuid());
reset role;
update public.ventures set status = 'planning', schedule_start_date = current_date + 30, schedule_end_date = current_date + 32,
    rsvp_by = now() + interval '7 days' where id = '90000000-0000-4000-8000-000000000001';
select public.submit_rsvp(tests.val('Ben'), 'in');
set local role authenticated;
select tests.as('c');
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'open', 'CREW-08 until RSVP by there is nothing to ask for');
reset role;
update public.ventures set rsvp_by = now() - interval '1 minute', max_opt_ins = 1 where id = '90000000-0000-4000-8000-000000000001';

-- Asking to come back -----------------------------------------------------------------------------
set local role anon;
select tests.as(null);
select tests.ok((public.invitation(tests.val('v1')) ->> 'can_ask_back')::boolean, 'CREW-08 the invitation says someone who missed RSVP by can ask');
select tests.fails($$select public.ask_for_spot(tests.val('v1'), tests.val('Linda'))$$, '42501', 'CREW-08 asking to come back needs an account');
select tests.fails($$select public.my_notices()$$, '42501', 'CREW-05 notices need an account');
set local role authenticated;
select tests.as('e');
-- Someone new asks to join instead (m4_ask_after_lock.sql), whatever private link they hold.
select public.ask_for_spot(tests.val('v1')), public.ask_for_spot(tests.val('v1'), 'nope'), public.ask_for_spot(tests.val('v1'), tests.val('Ben'));
reset role;
select tests.ok((select count(*) = 1 and bool_and(membership_id is null) from public.spot_requests where account_id = '00000000-0000-4000-8000-00000000000e'),
  'CREW-08 someone who never missed RSVP by here asks to join, not to come back');
delete from public.spot_requests where account_id = '00000000-0000-4000-8000-00000000000e';
delete from net.http_request_queue where convert_from(body, 'UTF8') like '%asked for a spot%';
set local role authenticated;
select tests.as('d');
select tests.ok(public.ask_for_spot(tests.val('v1'), tests.val('Linda')) ->> 'outcome' = 'asked', 'CREW-08 a guest asks with the private link they hold');
select tests.ok(public.ask_for_spot(tests.val('v1'), tests.val('Linda')) ->> 'outcome' = 'asked', 'CREW-08 asking twice is fine');
select tests.ok(tests.email_count() = 1 and (select e #>> '{to,0}' = 'a@example.test' and e ->> 'subject' = 'Linda asked to come back to Cabin weekend' from tests.emails() e),
  'CREW-08 the Planner is emailed once');
select tests.ok(tests.member('Linda') ->> 'account_id' = '00000000-0000-4000-8000-00000000000d' and tests.member('Linda') ->> 'status' = 'lapsed',
  'CREW-08 the guest''s entry is linked to their account, and still out of the Crew');
select tests.as('e');
select public.ask_for_spot(tests.val('v1'), tests.val('Linda'));
reset role;
select tests.ok((select count(*) = 1 and bool_and(membership_id is null) from public.spot_requests where account_id = '00000000-0000-4000-8000-00000000000e'),
  'CREW-08 an entry linked to one account can''t be claimed by another');
delete from public.spot_requests where account_id = '00000000-0000-4000-8000-00000000000e';
delete from net.http_request_queue where convert_from(body, 'UTF8') like '%asked for a spot%';
set local role authenticated;
select tests.as('d');
select tests.ok((public.invitation(tests.val('v1')) ->> 'lapsed')::boolean and public.spot_request(tests.val('v1')) ->> 'status' = 'asked',
  'CREW-08 they see that they asked from any device');
select public.email_me_about_spot(tests.val('v1'), true);
select tests.as('c');
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'asked', 'CREW-08 a member with an account asks without a private link');
select tests.ok(public.my_notices() = '{"asked": [], "let_in": []}', 'CREW-08 someone still waiting has no notice');

-- The Planner --------------------------------------------------------------------------------------
select tests.as('a');
select tests.ok(n #>> '{asked,0,count}' = '2' and n #>> '{asked,0,title}' = 'Cabin weekend' and (n #>> '{asked,0,back}')::boolean
    and jsonb_array_length(n -> 'asked') = 1, 'CREW-05 the Planner''s notices count who asked') from public.my_notices() n;
select tests.ok(jsonb_array_length(r -> 'requests') = 2 and (r ->> 'late')::boolean
    and (select bool_and((q ->> 'back')::boolean) from jsonb_array_elements(r -> 'requests') q),
  'CREW-08 the Planner sees who asked to come back, though joining has closed') from tests.requests(1) r;
select tests.as('b');
select tests.fails($$select public.make_room(tests.request('Linda'))$$, '42501', 'CREW-08 another account can''t let them back in');
select tests.ok(public.my_notices() = '{"asked": [], "let_in": []}', 'CREW-05 another account sees none of it');
select tests.as('a');
select tests.ok(r ->> 'outcome' = 'made' and r ->> 'limit' = '2' and (r ->> 'emailed')::boolean,
  'CREW-08 Let back in raises a full limit by one and emails the person') from public.make_room(tests.request('Linda')) r;
select tests.ok(tests.member('Linda') ->> 'status' = 'active' and tests.spot_limit(1) = 2 and tests.email_count() = 3
    and (select e #>> '{to,0}' = 'd@example.test' and e ->> 'subject' = 'You’re back in Cabin weekend' from tests.emails() e limit 1),
  'CREW-08 and returns their entry');
select tests.as('d');
select tests.ok(n #>> '{let_in,0,token}' = tests.val('v1') and n #>> '{let_in,0,planner}' = 'Maya Lopez' and (n #>> '{let_in,0,back}')::boolean,
  'CREW-08 the person let back in has a notice') from public.my_notices() n;
select tests.ok(public.rsvp_venture(tests.val('v1'), 'Linda', 'in', gen_random_uuid()) ->> 'outcome' = 'updated', 'CREW-08 and can RSVP from the group link');
select tests.ok(public.my_notices() = '{"asked": [], "let_in": []}', 'CREW-08 answering clears the notice');

-- Let back in on Who finishes a request too, and Not now clears one ----------------------------------
select tests.as('a');
select tests.ok(public.let_back_in((tests.member('Cora') ->> 'id')::uuid) ->> 'outcome' = 'full', 'CREW-08 Let back in on Who still needs a free spot');
update public.ventures set max_opt_ins = 3 where id = '90000000-0000-4000-8000-000000000001';
select tests.ok(public.let_back_in((tests.member('Cora') ->> 'id')::uuid) ->> 'outcome' = 'let_in', 'CREW-08 Let back in on Who works on someone who asked');
select tests.ok(jsonb_array_length(tests.requests(1) -> 'requests') = 0 and tests.email_count() = 3,
  'CREW-08 and finishes the request, with no email they didn''t ask for');
select tests.as('c');
select tests.ok((public.my_notices() #>> '{let_in,0,back}')::boolean, 'CREW-08 they still get a notice in the app');
reset role;
update public.memberships set status = 'lapsed', let_back_in_at = null where display_name = 'Cora';
set local role authenticated;
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'asked', 'CREW-08 someone who misses it again can ask again');
select tests.as('a');
select tests.ok(public.dismiss_spot_request(tests.request('Cora')) ->> 'limit' = '3', 'CREW-08 Not now leaves the limit');
select tests.ok(public.my_notices() -> 'asked' = '[]', 'CREW-08 and clears the request and its notice');

-- Once it starts -------------------------------------------------------------------------------------
select tests.as('c');
select public.ask_for_spot(tests.val('v1'));
reset role;
alter table public.ventures disable trigger user;
update public.ventures set schedule_start_date = current_date - 2, schedule_end_date = current_date - 1 where id = '90000000-0000-4000-8000-000000000001';
alter table public.ventures enable trigger user;
set local role authenticated;
select tests.ok(not (public.invitation(tests.val('v1')) ->> 'can_ask_back')::boolean, 'CREW-08 once it starts, no one can ask');
select tests.as('a');
select tests.ok(jsonb_array_length(tests.requests(1) -> 'requests') = 0 and public.my_notices() -> 'asked' = '[]'
    and public.make_room(tests.request('Cora')) ->> 'outcome' = 'closed', 'CREW-08 and waiting requests can''t be let in');

rollback;
