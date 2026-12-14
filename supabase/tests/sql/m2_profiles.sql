-- M2 part 1 tests: profiles and profile photos (plan 5.3 and 5.4; PRD v0.40; CREW-01).
-- A person reads and changes only their own profile and photo files; a signed-out visitor sees
-- none. Runs in one transaction and rolls back. Each check prints "ok - <name>" or stops the run.

begin;

create schema tests;
grant usage on schema tests to anon, authenticated;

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

grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'person-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'person-b@example.test');

do $$
begin
  perform tests.ok(
    (select not public and file_size_limit = 262144 and allowed_mime_types = array['image/jpeg']
       from storage.buckets where id = 'profile-photos'),
    'CREW-01 profiles: the photo bucket is private and takes small JPEGs only'
  );
end;
$$;

-- A signs up: name and photo.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.profiles (display_name, photo_path)
values ('Linda', '00000000-0000-4000-8000-00000000000a/one.jpg');
insert into storage.objects (bucket_id, name, owner)
values ('profile-photos', '00000000-0000-4000-8000-00000000000a/one.jpg', '00000000-0000-4000-8000-00000000000a');

do $$
declare
  changed integer;
begin
  perform tests.ok(
    (select id from public.profiles) = '00000000-0000-4000-8000-00000000000a',
    'CREW-01 profiles: a new profile belongs to the signed-in account by default'
  );
  update public.profiles set display_name = 'Linda K' where id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics changed = row_count;
  perform tests.ok(changed = 1, 'CREW-01 profiles: a person can change their own name');
  perform tests.ok((select count(*) from storage.objects) = 1, 'CREW-01 profiles: a person reads their own photo file');
end;
$$;

select tests.fails(
  $sql$insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Again')$sql$,
  '23505',
  'CREW-01 profiles: one profile per account'
);
select tests.fails(
  $sql$update public.profiles set display_name = '   ' where id = '00000000-0000-4000-8000-00000000000a'$sql$,
  '23514',
  'CREW-01 profiles: the name can''t be blank'
);
select tests.fails(
  $sql$update public.profiles set display_name = repeat('a', 61) where id = '00000000-0000-4000-8000-00000000000a'$sql$,
  '23514',
  'CREW-01 profiles: the name is at most 60 characters'
);
select tests.fails(
  $sql$update public.profiles set photo_path = '00000000-0000-4000-8000-00000000000b/theirs.jpg' where id = '00000000-0000-4000-8000-00000000000a'$sql$,
  '23514',
  'CREW-01 profiles: a profile can only point at a photo in its own folder'
);
select tests.fails(
  $sql$insert into storage.objects (bucket_id, name) values ('profile-photos', '00000000-0000-4000-8000-00000000000b/planted.jpg')$sql$,
  '42501',
  'CREW-01 profiles: a person can''t add a photo to someone else''s folder'
);

-- B sees and changes nothing of A's.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  changed integer;
begin
  perform tests.ok((select count(*) from public.profiles) = 0, 'CREW-01 profiles: another account can''t read a profile');
  perform tests.ok((select count(*) from storage.objects) = 0, 'CREW-01 profiles: another account can''t read a profile photo');

  update public.profiles set display_name = 'Taken' where id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics changed = row_count;
  perform tests.ok(changed = 0, 'CREW-01 profiles: another account can''t change a profile');

  -- Supabase refuses direct deletes from storage tables, so replacing stands in for removing.
  update storage.objects set name = '00000000-0000-4000-8000-00000000000b/stolen.jpg'
    where name like '00000000-0000-4000-8000-00000000000a/%';
  get diagnostics changed = row_count;
  perform tests.ok(changed = 0, 'CREW-01 profiles: another account can''t replace or move a profile photo');
end;
$$;

select tests.fails(
  $sql$insert into public.profiles (id, display_name) values ('00000000-0000-4000-8000-00000000000a', 'Imposter')$sql$,
  '42501',
  'CREW-01 profiles: no one can make a profile for another account'
);
select tests.fails(
  $sql$delete from public.profiles$sql$,
  '42501',
  'CREW-01 profiles: profiles aren''t deleted directly'
);

-- Signed out: nothing.
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.fails($sql$select count(*) from public.profiles$sql$, '42501', 'CREW-01 profiles: a signed-out visitor can''t read profiles');

-- Back to A: untouched.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
begin
  perform tests.ok((select display_name from public.profiles) = 'Linda K', 'CREW-01 profiles: the profile is unchanged after another account''s attempts');
  perform tests.ok((select count(*) from storage.objects) = 1, 'CREW-01 profiles: the photo is still there after another account''s attempts');
end;
$$;

rollback;
