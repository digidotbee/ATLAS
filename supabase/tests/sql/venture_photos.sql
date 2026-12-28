-- CREW-07 (PRD v0.92): one photo on a Venture's card. Only its Planner writes files, the group link
-- reads the card's current picture and nothing else, and a save that doesn't mention the photo keeps it.
begin;

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.ok(passed boolean, name text) returns void language plpgsql as $$
begin
  if passed is not true then raise exception 'FAILED: %', name; end if;
  raise notice 'ok - %', name;
end;
$$;
create function tests.fails(statement text, expected_state text, name text) returns void language plpgsql as $$
begin
  begin execute statement; exception when others then
    if sqlstate <> expected_state then raise exception 'FAILED: % (expected %, got %: %)', name, expected_state, sqlstate, sqlerrm; end if;
    raise notice 'ok - %', name;
    return;
  end;
  raise exception 'FAILED: % (the statement succeeded)', name;
end;
$$;
create function tests.save(extra jsonb) returns jsonb language sql as $$
  select public.write_venture(
    (select to_jsonb(v) - 'photo_path' - 'photo_position' from public.ventures v where id = '00000000-0000-4000-8000-0000000000a1') || extra,
    '[]', false);
$$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.ventures (id, planner_id, title, time_zone, launched_at, planning_data) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000000a', 'Cabin', 'UTC', now(), '{}'),
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-00000000000b', 'Beach', 'UTC', now(), '{}');
create temp table links as select id, group_token from public.ventures;
grant select on links to anon, authenticated;

select tests.ok((select not public and file_size_limit = 2097152 and allowed_mime_types = array['image/jpeg']
  from storage.buckets where id = 'venture-photos'), 'CREW-07 photos: the bucket is private and takes JPEGs up to 2 MB');

-- A adds a photo to their own Venture.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into storage.objects (bucket_id, name)
select 'venture-photos', '00000000-0000-4000-8000-00000000000a/00000000-0000-4000-8000-0000000000a1/' || f from unnest(array[
  '10000000-0000-4000-8000-000000000001.jpg', '10000000-0000-4000-8000-000000000001-full.jpg', '10000000-0000-4000-8000-000000000002.jpg']) f;
select tests.fails($sql$insert into storage.objects (bucket_id, name) values ('venture-photos',
  '00000000-0000-4000-8000-00000000000b/00000000-0000-4000-8000-0000000000b1/10000000-0000-4000-8000-000000000003.jpg')$sql$,
  '42501', 'CREW-07 photos: nobody adds a file to another Planner''s folder');
select tests.fails($sql$insert into storage.objects (bucket_id, name) values ('venture-photos',
  '00000000-0000-4000-8000-00000000000a/00000000-0000-4000-8000-0000000000b1/10000000-0000-4000-8000-000000000003.jpg')$sql$,
  '42501', 'CREW-07 photos: a file goes only into a Venture of the Planner''s own');

select tests.save('{"photo_path":"00000000-0000-4000-8000-00000000000a/00000000-0000-4000-8000-0000000000a1/10000000-0000-4000-8000-000000000001.jpg","photo_position":30}');
select tests.ok((select photo_position = 30 and photo_path like '%000001.jpg' from public.ventures), 'CREW-07 photos: a save puts the photo on the Venture');
select tests.save('{"title":"Cabin weekend"}');
select tests.ok((select title = 'Cabin weekend' and photo_position = 30 and photo_path is not null from public.ventures),
  'CREW-07 photos: a client from before photos keeps the photo when it saves');
select tests.fails($sql$select tests.save('{"photo_path":"00000000-0000-4000-8000-00000000000b/00000000-0000-4000-8000-0000000000b1/10000000-0000-4000-8000-000000000003.jpg"}')$sql$,
  '23514', 'CREW-07 photos: a Venture can''t point at another Venture''s photo');
select tests.fails($sql$select tests.save('{"photo_path":"00000000-0000-4000-8000-00000000000a/00000000-0000-4000-8000-0000000000a1/10000000-0000-4000-8000-000000000001-full.jpg"}')$sql$,
  '23514', 'CREW-07 photos: a Venture can''t show the whole photo, only the framed one');

-- Another account sees no files.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select tests.ok((select count(*) = 0 from storage.objects), 'CREW-07 photos: another account reads none of the files');

-- The group link, signed out.
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok((select count(*) = 0 from storage.objects), 'CREW-07 photos: a signed-out visitor without a link reads nothing');
select set_config('request.headers', '{}', true);
select tests.ok((select count(*) = 0 from storage.objects), 'CREW-07 photos: a request that names no link reads nothing');
select set_config('request.headers', json_build_object('x-invitation-token', (select group_token from links where id = '00000000-0000-4000-8000-0000000000b1'))::text, true);
select tests.ok((select count(*) = 0 from storage.objects), 'CREW-07 photos: another Venture''s link reads nothing');
select set_config('request.headers', json_build_object('x-invitation-token', (select group_token from links where id = '00000000-0000-4000-8000-0000000000a1'))::text, true);
select tests.ok((select array_agg(name) = array['00000000-0000-4000-8000-00000000000a/00000000-0000-4000-8000-0000000000a1/10000000-0000-4000-8000-000000000001.jpg']
  from storage.objects), 'CREW-07 photos: the group link reads the card''s current picture only, never the whole photo or an older one');
select tests.ok(public.invitation_photo((select group_token from links where id = '00000000-0000-4000-8000-0000000000a1')) like '%000001.jpg'
  and public.invite_preview((select group_token from links where id = '00000000-0000-4000-8000-0000000000a1')) ->> 'photo' like '%000001.jpg'
  and public.invitation_photo('nobody') is null, 'CREW-07 photos: the link names the photo to the invitation and the chat preview');

-- Removed: the link reads nothing at once, even before the file is deleted.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.save('{"photo_path":null,"photo_position":null}');
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok((select count(*) = 0 from storage.objects), 'CREW-07 photos: a removed photo is closed to the link at once');

rollback;
