-- Ask for a spot and Make room (CREW-04, CREW-05, PRD v0.67).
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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'planner-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'planner-b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'cora@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'linda@example.test'),
  ('00000000-0000-4000-8000-00000000000e', 'omar@example.test'),
  ('00000000-0000-4000-8000-00000000000f', 'nameless@example.test');
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez'), ('00000000-0000-4000-8000-00000000000c', 'Cora Bell'),
  ('00000000-0000-4000-8000-00000000000d', 'Linda <b>'), ('00000000-0000-4000-8000-00000000000e', 'Omar');

-- 1: proposed dates, one spot. 2: a fixed date, one spot. 3: proposed dates past Opt in by, one spot.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data,
    schedule_start_date, schedule_end_date, rsvp_by)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Cabin weekend', 'America/Los_Angeles',
      'decision', 'voting', now(), 1, now() + interval '3 days', '{}', null, null, null),
    ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Dim Sum', 'America/Los_Angeles',
      'fixed', 'planning', now(), 1, null, '{}', current_date + 30, current_date + 30, now() + interval '7 days'),
    ('90000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-00000000000a', 'Picnic', 'America/Los_Angeles',
      'decision', 'voting', now(), 1, now() + interval '3 days', '{}', null, null, null);
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '90000000%';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select id, (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34
  from public.ventures where id in ('90000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000003');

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

-- Asking ------------------------------------------------------------------------------------------
set local role authenticated;
select tests.as('d');
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'open', 'CREW-04 with a spot free there is nothing to ask for');
set local role anon;
select tests.as(null);
select public.join_venture(tests.val('v1'), 'Noor', array[current_date + 31], gen_random_uuid());
select public.join_venture(tests.val('v3'), 'Noor', array[current_date + 31], gen_random_uuid());
select public.rsvp_venture(tests.val('v2'), 'Ben', 'in', gen_random_uuid());

select tests.ok(i ->> 'state' = 'full' and (i ->> 'can_ask')::boolean and i -> 'venture_id' = 'null'::jsonb,
  'CREW-04 a full Venture says a visitor can ask, and never gives them its ID')
  from public.invitation(tests.val('v1')) i;
select tests.fails($$select public.ask_for_spot(tests.val('v1'))$$, '42501', 'CREW-04 asking needs an account');
select tests.fails($$select * from public.spot_requests$$, '42501', 'CREW-04 a visitor can''t read requests');
select tests.fails($$select public.make_room(tests.request('Linda'))$$, '42501', 'CREW-05 a visitor can''t make room');
set local role authenticated;
select tests.as('f');
select tests.fails($$select public.ask_for_spot(tests.val('v1'))$$, '22023', 'CREW-04 asking needs the account''s name');
select tests.as('d');
select tests.fails($$select public.ask_for_spot('nope')$$, 'P0002', 'CREW-04 asking needs a real invitation');
select tests.fails($$select public.email_me_about_spot(tests.val('v1'), true)$$, 'P0002', 'CREW-04 only someone who asked can choose an email');
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'asked'
    and public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'asked', 'CREW-04 asking for a spot, twice');
select tests.ok(tests.email_count() = 1 and e ->> 'subject' = 'Linda <b> asked for a spot in Cabin weekend'
    and e -> 'to' = '["planner-a@example.test"]'::jsonb and e ->> 'html' like '%Linda &lt;b&gt; asked%'
    and e ->> 'text' like '%https://ifcancan.app/ventures/90000000-0000-4000-8000-000000000001/plan',
  'CREW-04 the Planner is emailed once, with the name escaped') from tests.emails() e;
select tests.ok(e ->> 'from' = 'ifcancan <greetings@mail.ifcancan.app>' and e::text not ilike '%orivoir%',
  'CREW-04 the email comes from ifcancan and names no other address') from tests.emails() e;
select tests.ok(public.spot_request(tests.val('v1')) = '{"status":"asked","notified":true,"email_me":false}'::jsonb,
  'CREW-04 the person sees that the Planner was notified');
select tests.ok(public.join_venture(tests.val('v1'), 'Linda', array[current_date + 31], gen_random_uuid()) ->> 'outcome' = 'full',
  'CREW-04 asking alone lets no one in');
select tests.fails($$select * from public.spot_requests$$, '42501', 'CREW-04 an account can''t read requests');
select tests.fails($$select public.reserved_spots(null::public.ventures, null)$$, '42501', 'CREW-05 the helpers aren''t callable');
select tests.fails($$select public.send_email('00000000-0000-4000-8000-00000000000a', 'a', 'b', 'c', '/')$$, '42501', 'CREW-04 nobody can send email themselves');
select public.email_me_about_spot(tests.val('v1'), true);
select tests.ok((public.spot_request(tests.val('v1')) ->> 'email_me')::boolean, 'CREW-04 the person chooses to be emailed');
select tests.as('c');
select tests.ok(public.spot_request(tests.val('v1')) is null, 'CREW-04 only the account that asked sees its request');

-- The Planner sees it --------------------------------------------------------------------------------
select tests.as('b');
select tests.fails($$select tests.requests(1)$$, '42501', 'CREW-05 another Planner can''t see who asked');
select tests.fails($$select public.make_room(tests.request('Linda'))$$, '42501', 'CREW-05 another Planner can''t make room');
select tests.fails($$select public.dismiss_spot_request(tests.request('Linda'))$$, '42501', 'CREW-05 another Planner can''t dismiss a request');
select tests.ok(public.invitation(tests.val('v1')) -> 'venture_id' = 'null'::jsonb, 'CREW-04 another account isn''t taken for the Planner');
select tests.as('a');
select tests.fails($$select public.ask_for_spot(tests.val('v1'))$$, '42501', 'CREW-04 the Planner can''t ask for a spot in their own Venture');
select tests.ok(public.invitation(tests.val('v1')) ->> 'venture_id' = '90000000-0000-4000-8000-000000000001',
  'CREW-04 the Planner''s own account is recognized from the group link');
select tests.ok((r ->> 'open')::boolean and jsonb_array_length(r -> 'requests') = 1
    and r #>> '{requests,0,name}' = 'Linda <b>' and not (r #>> '{requests,0,made}')::boolean and r::text not like '%@%',
  'CREW-05 the Planner sees one request, by name, with no email address') from tests.requests(1) r;
select tests.ok(public.crew_counts() ->> '90000000-0000-4000-8000-000000000001' = '1', 'CREW-04 asking takes no spot');

-- Make room -----------------------------------------------------------------------------------------
select tests.ok(public.make_room(tests.request('Linda')) = '{"outcome":"made","limit":2,"emailed":true}'::jsonb
    and public.make_room(tests.request('Linda')) = '{"outcome":"made","limit":2,"emailed":true}'::jsonb and tests.spot_limit(1) = 2,
  'CREW-05 Make room raises the limit by one, once');
select tests.ok(tests.email_count() = 2 and e -> 'to' = '["linda@example.test"]'::jsonb
    and e ->> 'subject' = 'There’s room for you in Cabin weekend' and e ->> 'text' like '%Log in and answer by %to take it.%'
    and e ->> 'text' like '%https://ifcancan.app/invite/' || tests.val('v1'),
  'CREW-05 Make room emails Linda once, because she chose it') from (select * from tests.emails() limit 1) x(e);
select tests.ok((tests.requests(1) #>> '{requests,0,emailed}')::boolean, 'CREW-05 the Planner sees that Linda was emailed');
select tests.ok(public.my_notices() = '{"asked": [], "let_in": []}', 'CREW-05 making room clears the Planner''s notice');
select tests.as('d');
select tests.ok(n #>> '{let_in,0,title}' = 'Cabin weekend' and not (n #>> '{let_in,0,back}')::boolean, 'CREW-04 Linda has a notice that there''s room')
  from public.my_notices() n;
set local role anon;
select tests.as(null);
select tests.ok(public.invitation(tests.val('v1')) ->> 'state' = 'full'
    and public.join_venture(tests.val('v1'), 'Quick', array[current_date + 31], gen_random_uuid()) ->> 'outcome' = 'full',
  'CREW-05 nobody else can take the spot made for Linda');
set local role authenticated;
select tests.as('d');
select tests.ok(public.spot_request(tests.val('v1')) ->> 'status' = 'ready'
    and public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'open', 'CREW-04 Linda''s own link says there''s room');
select tests.ok(public.join_venture(tests.val('v1'), 'Linda', array[current_date + 31], gen_random_uuid()) ->> 'outcome' = 'joined',
  'CREW-04 Linda answers and takes her spot');
select tests.ok(public.spot_request(tests.val('v1')) is null
    and public.invitation(tests.val('v1')) ->> 'state' = 'full', 'CREW-04 the request is used up, and the Venture is full again');
select tests.as('a');
select tests.ok(jsonb_array_length(tests.requests(1) -> 'requests') = 0
    and public.crew_counts() ->> '90000000-0000-4000-8000-000000000001' = '2', 'CREW-05 Linda is in the Crew and off the list');

-- Someone removed can ask to come back
select public.remove_from_crew((select id from public.memberships where display_name = 'Linda'));
update public.ventures set max_opt_ins = 1 where id = '90000000-0000-4000-8000-000000000001';
select tests.as('d');
select tests.ok(public.ask_for_spot(tests.val('v1')) ->> 'outcome' = 'asked' and tests.email_count() = 3,
  'CREW-04 someone who was in and was removed can ask to come back');

-- A fixed date, passed over, then taken back -----------------------------------------------------------
select tests.as('c');
select public.ask_for_spot(tests.val('v2'));
select tests.as('a');
select tests.ok(public.dismiss_spot_request(tests.request('Cora')) = '{"limit":1}'::jsonb, 'CREW-05 Not now leaves the limit');
select tests.ok(jsonb_array_length(tests.requests(2) -> 'requests') = 0, 'CREW-05 and takes the request off the list');
select tests.as('c');
select tests.ok(public.spot_request(tests.val('v2')) ->> 'status' = 'asked'
    and public.ask_for_spot(tests.val('v2')) ->> 'outcome' = 'asked' and tests.email_count() = 4,
  'CREW-05 the person isn''t told, and asking again emails no one');
reset role;
update public.spot_requests set status = 'pending' where id = tests.request('Cora');
set local role authenticated;
select tests.as('a');
select tests.ok(public.make_room(tests.request('Cora')) ->> 'limit' = '2'
    and public.dismiss_spot_request(tests.request('Cora')) ->> 'limit' = '1' and tests.spot_limit(2) = 1,
  'CREW-05 taking a spot back lowers the limit Make room raised');
select tests.ok(tests.email_count() = 4, 'CREW-05 Make room emails no one who didn''t choose it');
reset role;
update public.spot_requests set status = 'pending' where id = tests.request('Cora');
set local role authenticated;
select public.make_room(tests.request('Cora'));
select tests.as('c');
select tests.ok(public.spot_request(tests.val('v2')) ->> 'status' = 'ready'
    and public.rsvp_venture(tests.val('v2'), 'Cora', 'in', gen_random_uuid()) ->> 'outcome' = 'joined',
  'DATE-04 Cora RSVPs into the spot made for her');

-- Without a Resend key nothing is sent, and asking still works -------------------------------------------
reset role;
delete from vault.secrets where name = 'resend_api_key';
set local role authenticated;
select tests.as('e');
select tests.ok(public.ask_for_spot(tests.val('v2')) ->> 'outcome' = 'asked', 'CREW-04 asking works without an email key');
select tests.ok(tests.email_count() = 4
    and not (public.spot_request(tests.val('v2')) ->> 'notified')::boolean,
  'CREW-04 without an email key nothing is sent and the page doesn''t claim the Planner was notified');

-- A spot freed before Make room is used instead of raising the limit ----------------------------------
reset role;
update public.memberships set status = 'removed' where display_name = 'Ben' and venture_id = '90000000-0000-4000-8000-000000000002';
set local role authenticated;
select tests.as('a');
select tests.ok(public.make_room(tests.request('Omar')) ->> 'limit' = '2', 'CREW-05 Make room uses a free spot before raising the limit');
select tests.ok(public.dismiss_spot_request(tests.request('Omar')) ->> 'limit' = '2', 'CREW-05 and taking that one back leaves the limit');

-- Let back in can't take a held spot ------------------------------------------------------------------
reset role;
insert into public.memberships (venture_id, display_name, request_key, status) values ('90000000-0000-4000-8000-000000000002', 'Marcus', gen_random_uuid(), 'lapsed');
update public.spot_requests set status = 'approved' where id = tests.request('Omar');
set local role authenticated;
select tests.ok(public.let_back_in((select id from public.memberships where display_name = 'Marcus')) ->> 'outcome' = 'full',
  'CREW-08 Let back in can''t take a spot made for someone else');

-- Joining closed -------------------------------------------------------------------------------------
select tests.as('c');
select public.ask_for_spot(tests.val('v3'));
reset role;
update public.ventures set opt_in_by = now() - interval '1 minute' where id = '90000000-0000-4000-8000-000000000003';
set local role authenticated;
select tests.as('e');
select tests.ok(i ->> 'state' = 'full' and not (i ->> 'can_ask')::boolean
    and public.ask_for_spot(tests.val('v3')) ->> 'outcome' = 'closed',
  'CREW-04 once Opt in by passes, no one can ask') from public.invitation(tests.val('v3')) i;
select tests.as('a');
select tests.ok(not (tests.requests(3) ->> 'open')::boolean and public.make_room((tests.requests(3) #>> '{requests,0,id}')::uuid) ->> 'outcome' = 'closed'
    and tests.spot_limit(3) = 1, 'CREW-05 Make room waits while joining is closed');

rollback;
