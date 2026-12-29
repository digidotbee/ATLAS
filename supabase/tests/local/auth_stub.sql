-- A minimal stand-in for the parts of Supabase that the migrations and tests use, so the
-- database tests also run on a plain Postgres with no Docker (scripts/db-test-local.sh).
-- Never applied to a Supabase database: there the real auth schema and roles exist.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
-- The role PostgREST signs in with, whose settings hold the check before each request.
create role authenticator noinherit nologin;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key,
  email text
);

-- The other tables that hold something about an account (20261229040000_account_deletion.sql).
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade);
create table auth.flow_state (id uuid primary key default gen_random_uuid(), user_id uuid);
create table auth.audit_log_entries (id uuid primary key default gen_random_uuid(), payload json);

-- Same definition as Supabase's: the signed-in user's ID from the request's JWT claims.
create function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Storage (M2 profile photos): the bucket and object tables the policies use, with row-level
-- security on, as Supabase has it, and the same foldername() helper.
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  owner uuid,
  created_at timestamptz default now()
);

alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated;
grant select on storage.objects to anon;
grant select on storage.buckets to authenticated;

create function storage.foldername(name text)
returns text[]
language plpgsql
immutable
as $$
declare
  _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end;
$$;

grant execute on function storage.foldername(text) to anon, authenticated, service_role;

-- Stand-ins for Supabase Vault and pg_net, which send_email uses (20261224213000_m4_ask_for_a_spot.sql):
-- secrets in plain text, and a queue nothing ever sends.
create schema vault;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text not null);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text) returns uuid
language sql as $$ insert into vault.secrets (name, secret) values (new_name, new_secret) returning id; $$;
create schema net;
create table net.http_request_queue (id bigserial primary key, method text, url text, headers jsonb, body bytea);
create function net.http_post(url text, body jsonb default '{}', headers jsonb default '{}') returns bigint
language sql as $$ insert into net.http_request_queue (method, url, headers, body)
  values ('POST', url, headers, convert_to(body::text, 'UTF8')) returning id; $$;
