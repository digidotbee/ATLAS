-- M2 · Crew and joining, part 1: account profiles and their photos.
-- Implementation plan 5.3 (`profiles`), 5.4; PRD v0.40 (sign up asks for a name and an optional
-- photo; Google's name and photo are only suggestions); CREW-01, CREW-09.
--
-- One profile per account, made on the sign-up step. The photo is a path in the private
-- `profile-photos` bucket, under a folder named for the account, so pages never load it from
-- Google. In this part only the account itself reads its profile and photo; the Crews a person
-- joins get read access with memberships later in M2.

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  -- `<account id>/<file>` in the profile-photos bucket, or empty for no photo.
  photo_path text check (photo_path is null or photo_path like id::text || '/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'The name and optional photo a person chose at sign up (M2). Shown only to the Crews they join.';

create function public.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'A profile belongs to one account' using errcode = '23514';
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_before_update
before update on public.profiles
for each row execute function public.profiles_before_update();

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
-- No delete: removing an account (CREW-14, M4) removes its profile through the cascade.
grant select, insert, update on public.profiles to authenticated;

create policy "People read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "People create their own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "People change their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Profile photos ------------------------------------------------------------------------
-- Private bucket: files are read through short-lived signed URLs. The browser crops each photo
-- to a 256-pixel square and re-encodes it as JPEG before upload, which also drops the camera's
-- location data, so the bucket takes small JPEGs only.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 262144, array['image/jpeg']);

create policy "People read their own profile photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People add their own profile photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People replace their own profile photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People remove their own profile photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
