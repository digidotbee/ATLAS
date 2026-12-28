-- Helping plan (CREW-03, BOARD-02, PRD v0.90): asking, approving and ideas.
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
  ('00000000-0000-4000-8000-00000000000c', 'kai@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'linda@example.test');
insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-00000000000a', 'Maya Lopez'), ('00000000-0000-4000-8000-00000000000b', 'Pat'),
  ('00000000-0000-4000-8000-00000000000c', 'Kai Secretlastname'), ('00000000-0000-4000-8000-00000000000d', 'Linda');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins, planning_data,
    schedule_start_date, schedule_end_date, rsvp_by)
  values ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Dawn Patrol', 'UTC',
    'fixed', 'planning', now(), 8, '{}', current_date + 30, current_date + 32, now() + interval '7 days'),
    ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000b', 'Another', 'UTC',
    'fixed', 'planning', now(), 8, '{}', current_date + 30, current_date + 32, now() + interval '7 days');
insert into tests.saved select 'v' || right(id::text, 1), group_token from public.ventures where id::text like '90000000%';

create function tests.val(key text) returns text
language sql security definer as $$ select value from tests.saved where name = key; $$;
create function tests.as(who text) returns void
language sql as $$ select set_config('request.jwt.claims', case when who is null then ''
  else '{"sub":"00000000-0000-4000-8000-00000000000' || who || '","role":"authenticated"}' end, true); $$;
create function tests.member(who text) returns uuid
language sql security definer as $$ select id from public.memberships where display_name = who; $$;
create function tests.idea(n integer) returns uuid
language sql as $$ select ('70000000-0000-4000-8000-00000000000' || n)::uuid; $$;
create function tests.help() returns text
language sql as $$ select public.crew_ideas(tests.val('v1')) ->> 'help'; $$;
create function tests.names(ideas jsonb) returns text
language sql as $$ select coalesce(string_agg(e ->> 'name', ',' order by n), '') from jsonb_array_elements(ideas) with ordinality x (e, n); $$;
create function tests.roster_help(who text) returns text
language sql as $$
  select e ->> 'help' from jsonb_array_elements(public.crew_roster('90000000-0000-4000-8000-000000000001')) e where e ->> 'name' = who; $$;
create function tests.plan(data jsonb) returns void
language sql security definer as $$ update public.ventures set planning_data = data where id = '90000000-0000-4000-8000-000000000001'; $$;
grant execute on all functions in schema tests to anon, authenticated;

-- Asking -------------------------------------------------------------------------------------------------
set local role anon;
select tests.as(null);
insert into tests.saved select who, public.rsvp_venture(tests.val('v1'), who, answer, gen_random_uuid()) ->> 'token'
  from (values ('Ben', 'in'), ('Out', 'out')) a (who, answer);
select tests.ok(public.crew_ideas(tests.val('v1')) is null and public.crew_ideas(tests.val('v1'), tests.val('Out')) is null
    and public.crew_ideas(tests.val('v2'), tests.val('Ben')) is null, 'D6 ideas show only to someone who is in');
select tests.ok(public.crew_ideas(tests.val('v1'), tests.val('Ben')) = '{"help": null, "ideas": []}', 'CREW-03 a guest can look, and logs in to help');
select tests.fails($$select public.ask_to_help(tests.val('v1'))$$, '42501', 'CREW-03 a guest can''t ask');
select tests.fails($$select * from public.crew_ideas$$, '42501', 'CREW-03 nobody reads the table');

set local role authenticated;
select tests.as('c');
select tests.fails($$select public.ask_to_help(tests.val('v1'))$$, '42501', 'CREW-03 nor can an account that hasn''t answered');
select public.rsvp_venture(tests.val('v1'), 'Kai', 'in', gen_random_uuid());
select tests.ok(tests.help() = 'ask', 'CREW-03 once in and logged in, they can ask');
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(1), 0, null, 'Kayak')$$, '42501', 'CREW-03 adding an idea waits for the Planner');
select tests.fails($$select public.set_helps_plan(tests.member('Kai'), true)$$, '42501', 'CREW-03 nobody approves themselves');
select tests.ok(public.ask_to_help(tests.val('v1')) = 'asked', 'CREW-03 they ask');
select tests.ok(public.ask_to_help(tests.val('v1')) = 'asked' and tests.help() = 'asked', 'CREW-03 asking twice is one request');
select tests.as('d');
select public.rsvp_venture(tests.val('v1'), 'Linda', 'in', gen_random_uuid());

-- Approving ----------------------------------------------------------------------------------------------
select tests.as('b');
select tests.fails($$select public.set_helps_plan(tests.member('Kai'), true)$$, '42501', 'CREW-03 another Planner can''t approve');
select tests.fails($$select public.planner_ideas('90000000-0000-4000-8000-000000000001')$$, '42501', 'BOARD-02 or see the ideas');
select tests.as('a');
select tests.ok(tests.roster_help('Kai Secretlastname') = 'asked' and tests.roster_help('Linda') is null, 'CREW-03 the Planner sees who asked');
select public.set_helps_plan(tests.member('Linda'), true);
select tests.ok(tests.roster_help('Linda') = 'yes', 'CREW-03 the Planner can pick someone who logged in and never asked');
select tests.as('d');
select tests.ok(tests.help() = 'yes', 'CREW-03 and they help plan without asking');
select tests.as('a');
select public.set_helps_plan(tests.member('Linda'), false);
select tests.as('d');
select tests.ok(tests.help() = 'ask', 'CREW-03 taken back, someone who never asked can still ask');
select tests.as('a');
select tests.fails($$select public.set_helps_plan(tests.member('Ben'), true)$$, '42501', 'CREW-03 a guest without an account can''t help plan');
select public.set_helps_plan(tests.member('Kai'), false);
select tests.ok(tests.roster_help('Kai Secretlastname') = 'declined', 'CREW-03 Not now stays on the row');
select tests.as('c');
select tests.ok(tests.help() = 'asked' and public.ask_to_help(tests.val('v1')) = 'asked', 'CREW-03 and the member isn''t told');
select tests.as('a');
select tests.ok(tests.roster_help('Kai Secretlastname') = 'declined', 'CREW-03 asking again doesn''t bring it back');
select public.set_helps_plan(tests.member('Kai'), true);
select tests.ok(tests.roster_help('Kai Secretlastname') = 'yes', 'CREW-03 Approve still works after Not now');

-- Ideas --------------------------------------------------------------------------------------------------
select tests.as('c');
select tests.ok(tests.help() = 'yes', 'CREW-03 approved, they help plan');
select public.add_idea(tests.val('v1'), tests.idea(1), 0, 'morning', ' Kayak ', ' https://example.test/kayak ');
select public.add_idea(tests.val('v1'), tests.idea(1), 0, null, 'Kayak');
select public.add_idea(tests.val('v1'), tests.idea(2), null, null, 'Bonfire', '');
select public.add_idea(tests.val('v1'), tests.idea(3), 2, '10:30', 'Brunch');
select tests.ok(p -> 'ideas' -> 0 = '{"id": "70000000-0000-4000-8000-000000000001", "day": 0, "when": "morning", "name": "Kayak", "url": "https://example.test/kayak", "by": "Kai", "mine": true}'
    and tests.names(p -> 'ideas') = 'Kayak,Bonfire,Brunch', 'BOARD-02 an idea has a name, a day and a link, once') from public.crew_ideas(tests.val('v1')) p;
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(4), 0, null, '  ')$$, '23514', 'BOARD-02 an idea needs a name');
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(4), 0, null, 'X', 'javascript:alert(1)')$$, '23514', 'BOARD-02 a link must be a web address');
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(4), -1, null, 'X')$$, '23514', 'BOARD-02 and a day must be a day');
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(4), 0, 'noonish', 'X')$$, '23514', 'BOARD-02 a time is a part of the day or a clock time');
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(4), null, 'morning', 'X')$$, '23514', 'BOARD-02 and only on a day');
select tests.fails($$select public.add_idea(tests.val('v2'), tests.idea(4), 0, null, 'X')$$, '42501', 'BOARD-02 helping one Venture opens no other');
select tests.as('d');
select tests.ok(p::text not like '%mine%' and p::text not like '%Secretlastname%' and p #>> '{ideas,0,by}' = 'Kai',
  'BOARD-02 everyone who is in sees the ideas, by first name') from public.crew_ideas(tests.val('v1')) p;
select public.remove_idea(tests.idea(1));
select tests.fails($$select public.set_idea_aside(tests.idea(1), true)$$, 'P0002', 'BOARD-02 only the Planner sets one aside');
select tests.ok(tests.names(public.crew_ideas(tests.val('v1')) -> 'ideas') = 'Kayak,Bonfire,Brunch', 'BOARD-02 and only its author removes one');

-- The Planner decides --------------------------------------------------------------------------------------
select tests.as('a');
select tests.ok(tests.names(p) = 'Kayak,Bonfire,Brunch' and p #>> '{0,by}' = 'Kai Secretlastname', 'BOARD-02 the Planner sees each idea and whose it is')
  from public.planner_ideas('90000000-0000-4000-8000-000000000001') p;
select public.set_idea_aside(tests.idea(2), true);
select tests.ok(tests.names(public.planner_ideas('90000000-0000-4000-8000-000000000001')) = 'Kayak,Brunch', 'BOARD-02 Set aside takes it off the board');
select tests.as('d');
select tests.ok(tests.names(public.crew_ideas(tests.val('v1')) -> 'ideas') = 'Kayak,Brunch', 'BOARD-02 and away from the Crew');
select tests.as('c');
select tests.ok(tests.names(public.crew_ideas(tests.val('v1')) -> 'ideas') = 'Kayak,Bonfire,Brunch', 'BOARD-02 while its author keeps it');
select tests.as('a');
select public.set_idea_aside(tests.idea(2), false);
select tests.plan('{"decisions": [{"id": "d1", "category": "other", "day": 0, "title": "Kayak", "mode": "direct", "when": "morning"}, {"id": "d2", "category": "food", "day": 0, "title": "Food", "mode": "question", "when": "18:00"}, {"id": "d3", "category": "food", "day": 0, "title": "Food", "mode": "direct", "when": "<b>SECRET</b>"}],
  "candidates": [{"id": "70000000-0000-4000-8000-000000000001", "decisionId": "d1", "category": "other", "day": 0, "name": "Kayak", "status": "selected"},
    {"id": "c2", "decisionId": "d2", "category": "food", "day": 0, "name": "Tacos", "status": "selected"}, {"id": "c3", "decisionId": "d3", "category": "food", "day": 0, "name": "Snack", "status": "selected"}]}');
select tests.ok(tests.names(public.planner_ideas('90000000-0000-4000-8000-000000000001')) = 'Bonfire,Brunch', 'BOARD-02 an added idea is a plan, not an idea, and undo brings one back');
select tests.as('d');
select tests.ok(tests.names(public.crew_ideas(tests.val('v1')) -> 'ideas') = 'Bonfire,Brunch' and tests.names(public.crew_plan(tests.val('v1')) -> 'items') = 'Tacos,Kayak,Snack',
  'BOARD-02 and the Crew sees it once, in the plan');
select tests.ok(p @> '[{"name": "Kayak", "part": "morning"}, {"name": "Tacos", "time": "18:00"}]' and p::text not like '%SECRET%', 'D6 the plan says when, as a part of the day or a time')
  from (select public.crew_plan(tests.val('v1')) -> 'items') x (p);
reset role;
update public.ventures set schedule_end_date = current_date + 31 where id = '90000000-0000-4000-8000-000000000001';
update public.memberships set rsvp = 'in' where venture_id = '90000000-0000-4000-8000-000000000001' and display_name <> 'Out';
set local role authenticated;
select tests.as('a');
select tests.ok(p #> '{1,day}' = 'null' and p #>> '{1,name}' = 'Brunch' and p #> '{1,when}' = 'null', 'BOARD-02 an idea outside a shorter date waits in the Whole Venture')
  from public.planner_ideas('90000000-0000-4000-8000-000000000001') p;

-- Taking it back -------------------------------------------------------------------------------------------
select public.set_helps_plan(tests.member('Kai'), false);
select tests.as('c');
select tests.fails($$select public.add_idea(tests.val('v1'), tests.idea(5), 0, null, 'More')$$, '42501', 'CREW-03 taken back, they add nothing new');
select public.remove_idea(tests.idea(3));
select tests.ok(tests.names(public.crew_ideas(tests.val('v1')) -> 'ideas') = 'Bonfire', 'BOARD-02 but still remove their own');
select tests.as('a');
select public.remove_from_crew(tests.member('Kai'));
select tests.ok(public.planner_ideas('90000000-0000-4000-8000-000000000001') = '[]', 'CREW-05 a removed member''s open ideas go with them');
select tests.as('c');
select tests.ok(public.crew_ideas(tests.val('v1')) is null, 'CREW-05 and they see none');

rollback;
