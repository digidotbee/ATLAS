-- RSVPs to a locked date from anyone with the link, and asking to join after RSVP by (CREW-04, CREW-05, DATE-03, DATE-04, PRD v0.89).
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
  ('00000000-0000-4000-8000-00000000000a', 'planner@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'other@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'cora@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'dee@example.test'),
  ('00000000-0000-4000-8000-00000000000e', 'omar@example.test');
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez'), ('00000000-0000-4000-8000-00000000000b', 'Other'),
  ('00000000-0000-4000-8000-00000000000c', 'Cora'), ('00000000-0000-4000-8000-00000000000d', 'Dee'),
  ('00000000-0000-4000-8000-00000000000e', 'Omar');

-- 1: proposed dates with spots to spare. 2: a fixed date, two spots. 3: proposed dates, one spot. 4: stays in voting.
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, opt_in_by, planning_data,
    schedule_start_date, schedule_end_date, rsvp_by)
  select ('90000000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-4000-8000-00000000000a', 'Venture ' || n, 'America/Los_Angeles',
    case n when 2 then 'fixed' else 'decision' end, case n when 2 then 'planning' else 'voting' end, now(), case n when 1 then 5 when 2 then 2 else 1 end,
    case when n <> 2 then now() + interval '3 days' end, '{}', case n when 2 then current_date + 30 end, case n when 2 then current_date + 30 end,
    case n when 2 then now() + interval '7 days' end
  from generate_series(1, 4) n;
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '90000000%';
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  select id, (current_date + 30) || '/' || (current_date + 34), current_date + 30, current_date + 34
  from public.ventures where id::text like '90000000%' and schedule_mode = 'decision';

create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.id(n integer) returns uuid language sql as $$ select ('90000000-0000-4000-8000-00000000000' || n)::uuid; $$;
create function tests.request(who text, n integer) returns uuid
language sql security definer as $$ select r.id from public.spot_requests r join public.profiles p on p.id = r.account_id
  where p.display_name = who and r.venture_id = tests.id(n) order by r.status = 'joined', r.created_at desc limit 1; $$;
create function tests.spot_limit(n integer) returns integer
language sql security definer as $$ select max_opt_ins from public.ventures where id = tests.id(n); $$;
create function tests.as(who text) returns void
language sql as $$ select set_config('request.jwt.claims', case when who is null then ''
  else '{"sub":"00000000-0000-4000-8000-00000000000' || who || '","role":"authenticated"}' end, true); $$;
create function tests.last_email() returns jsonb
language sql security definer as $$ select convert_from(q.body, 'UTF8')::jsonb from net.http_request_queue q
  where q.url = 'https://api.resend.com/emails' order by q.id desc limit 1; $$;
create function tests.ask(n integer) returns text language sql as $$ select public.ask_for_spot(tests.val('v' || n)) ->> 'outcome'; $$;
create function tests.rsvp(n integer, who text, answer text) returns text
language sql as $$ select public.rsvp_venture(tests.val('v' || n), who, answer, gen_random_uuid()) ->> 'outcome'; $$;
create function tests.lock(n integer) returns void
language sql as $$
  select null::void from (select public.write_venture(to_jsonb(v) || jsonb_build_object('status', 'planning',
      'schedule_start_date', current_date + 30, 'schedule_end_date', current_date + 31, 'rsvp_by', now() + interval '7 days'), '[]', false)
    from public.ventures v where v.id = tests.id(n)) saved;
$$;
-- Moves a Venture's dates into the past, as time would.
create function tests.start(n integer) returns void
language plpgsql security definer as $$
begin
  alter table public.ventures disable trigger user;
  update public.ventures set schedule_start_date = current_date - 2, schedule_end_date = current_date - 2 where id = tests.id(n);
  alter table public.ventures enable trigger user;
end;
$$;
delete from vault.secrets where name = 'resend_api_key';
select vault.create_secret('test-key', 'resend_api_key');
grant execute on all functions in schema tests to anon, authenticated;

-- Someone answers each while voting. Dee asks for a spot in the full one before its date is set.
set local role anon;
select tests.as(null);
select public.join_venture(tests.val('v' || n), 'Ben', array[current_date + 31], gen_random_uuid()) from unnest(array[1, 3, 4]) n;
set local role authenticated;
select tests.as('d');
select tests.ok(tests.ask(3) = 'asked', 'CREW-04 Dee asks for a spot while voting');
select tests.as('a');
select tests.lock(1);
select tests.lock(3);

-- After the lock, until RSVP by ---------------------------------------------------------------------
reset role;
update public.ventures set opt_in_by = now() - interval '1 minute' where id = tests.id(1);
set local role anon;
select tests.as(null);
select tests.ok(i ->> 'state' = 'open' and (i ->> 'rsvp_open')::boolean and not (i ->> 'can_ask')::boolean,
  'DATE-03 a locked date is open to anyone with the link, even past Opt in by') from public.invitation(tests.val('v1')) i;
select tests.ok(tests.rsvp(1, 'Quick', 'in') = 'joined', 'DATE-04 someone new RSVPs to it without an account or the Planner''s OK');
select tests.ok(public.join_venture(tests.val('v1'), 'Late', array[current_date + 31], gen_random_uuid()) ->> 'outcome' = 'closed',
  'DATE-03 voting is closed: days from a page left open aren''t taken');
select tests.ok(i ->> 'state' = 'full' and (i ->> 'can_ask')::boolean and tests.rsvp(3, 'Quick', 'in') = 'full',
  'CREW-04 a locked date still stops at Max crew opt-ins, and says it is full') from public.invitation(tests.val('v3')) i;
select tests.fails($$select tests.ask(3)$$, '42501', 'CREW-04 asking still needs an account');
select tests.fails($$select public.joining_open(null::public.ventures)$$, '42501', 'CREW-04 the helper isn''t callable');
set local role authenticated;
select tests.as('c');
select tests.ok(tests.ask(1) = 'open', 'CREW-04 nobody has to ask while a spot is free');
select tests.as('d');
select public.email_me_about_spot(tests.val('v3'), true);
select tests.as('a');
select tests.ok((r ->> 'open')::boolean and not (r ->> 'late')::boolean and r #>> '{requests,0,name}' = 'Dee', 'CREW-05 a request from before the lock is still there')
  from public.crew_spot_requests(tests.id(3)) r;
select tests.ok(public.make_room(tests.request('Dee', 3)) ->> 'outcome' = 'made' and tests.spot_limit(3) = 2, 'CREW-05 Make room raises a full limit by one');
select tests.ok(tests.last_email() ->> 'text' like '%Log in and answer by %to take it.%', 'CREW-05 and emails Dee, with RSVP by');

-- After RSVP by -------------------------------------------------------------------------------------
reset role;
update public.ventures set rsvp_by = now() - interval '1 minute' where id in (tests.id(1), tests.id(2), tests.id(3));
set local role anon;
select tests.as(null);
select tests.ok(i ->> 'state' = 'closed' and i ->> 'closed_reason' = 'rsvp' and (i ->> 'can_ask')::boolean and tests.rsvp(1, 'Quick', 'in') = 'closed',
  'DATE-03 after RSVP by nobody new joins without the Planner''s OK, and they can ask') from public.invitation(tests.val('v1')) i;
set local role authenticated;
select tests.as('c');
select tests.ok(tests.ask(1) = 'asked' and tests.ask(1) = 'asked', 'CREW-04 with spots free, the request still goes to the Planner');
select tests.ok(tests.last_email() ->> 'text' like 'Cora asked for a spot in Venture 1. Joining has closed, so it’s up to you.%',
  'CREW-04 the email says why it needs an OK');
select tests.ok(tests.rsvp(1, 'Cora', 'in') = 'closed' and public.spot_request(tests.val('v1')) ->> 'status' = 'asked',
  'CREW-04 asking alone lets no one in');
select tests.as('b');
select tests.fails($$select public.make_room(tests.request('Cora', 1))$$, '42501', 'CREW-05 another account can''t let her in');
select tests.as('a');
select tests.ok((r ->> 'open')::boolean and (r ->> 'late')::boolean and r #>> '{requests,0,name}' = 'Cora', 'CREW-05 the Planner sees who asked, to let in')
  from public.crew_spot_requests(tests.id(1)) r;
select tests.ok(jsonb_array_length(public.my_notices() -> 'asked') = 1, 'CREW-05 and on Home');
select tests.ok(public.make_room(tests.request('Cora', 1)) ->> 'outcome' = 'made' and tests.spot_limit(1) = 5, 'CREW-05 Let in uses a free spot');
set local role anon;
select tests.as(null);
select tests.ok(tests.rsvp(1, 'Late', 'in') = 'closed', 'CREW-05 nobody else can use it');
set local role authenticated;
select tests.as('c');
select tests.ok(public.spot_request(tests.val('v1')) ->> 'status' = 'ready' and tests.ask(1) = 'open'
    and public.my_notices() #>> '{let_in,0,title}' = 'Venture 1', 'CREW-04 Cora sees she''s in');
select tests.ok(tests.rsvp(1, 'Cora', 'in') = 'joined', 'DATE-04 and RSVPs');
select tests.ok(public.my_notices() -> 'let_in' = '[]', 'CREW-04 and her notice goes');

-- Removed after RSVP by: they ask again, and the Planner decides.
select tests.as('a');
select public.remove_from_crew((select id from public.memberships where display_name = 'Cora'));
select tests.as('c');
select tests.ok(tests.rsvp(1, 'Cora', 'in') = 'closed' and tests.ask(1) = 'asked', 'CREW-05 someone removed after RSVP by can only ask');
select tests.as('d');
select tests.ok(tests.rsvp(3, 'Dee', 'in') = 'joined' and tests.rsvp(3, 'Dee', 'out') = 'updated',
  'CREW-08 someone let in answers after RSVP by, and can change it until the start');
select tests.as('e');
select tests.ok(i ->> 'closed_reason' = 'rsvp' and (i ->> 'can_ask')::boolean and tests.ask(2) = 'asked',
  'DATE-04 a fixed date past RSVP by can be asked about too') from public.invitation(tests.val('v2')) i;
select public.email_me_about_spot(tests.val('v2'), true);
select tests.as('a');
select tests.ok(public.make_room(tests.request('Omar', 2)) ->> 'outcome' = 'made' and tests.last_email() ->> 'text' like '%answer before it starts to take it.%',
  'CREW-05 let in after RSVP by, the email says until the start');

-- Once it starts ------------------------------------------------------------------------------------
select tests.start(1);
select tests.start(2);
select tests.ok(not (public.crew_spot_requests(tests.id(1)) ->> 'open')::boolean and public.make_room(tests.request('Cora', 1)) ->> 'outcome' = 'closed'
    and public.my_notices() -> 'asked' = '[]', 'CREW-05 once it starts, no one can be let in');
select tests.as('e');
select tests.ok(not (public.invitation(tests.val('v2')) ->> 'can_ask')::boolean and tests.ask(2) = 'closed' and tests.rsvp(2, 'Omar', 'in') = 'closed'
    and public.my_notices() -> 'let_in' = '[]', 'CREW-04 nobody can ask, or use a spot they were given');

-- Dates still open ----------------------------------------------------------------------------------
reset role;
update public.ventures set opt_in_by = now() - interval '1 minute' where id = tests.id(4);
set local role authenticated;
select tests.ok(not (public.invitation(tests.val('v4')) ->> 'can_ask')::boolean and tests.ask(4) = 'closed',
  'DATE-02 past Opt in by, asking waits until the date is set');

rollback;
