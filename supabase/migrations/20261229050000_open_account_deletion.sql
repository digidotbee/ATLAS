-- Opens Delete account and Delete my answer to people, with their screens (CREW-14, CREW-15).
-- Run after 20261229040000_account_deletion.sql, and only once the cleanup Worker (src/cleanup) runs with its key:
-- without it an accepted deletion would wait forever. Every client before it keeps working.
-- To close it again: supabase/rollback/20261229050000_open_account_deletion.sql.
begin;

-- What Delete account shows before anything is deleted: how many Ventures this account planned, how many other
-- Crews it's in, and which of this browser's private links open an answer no account holds: [{token, name, title}].
-- The links are the ones this browser sent, so it learns nothing it couldn't open one by one.
create function public.deletion_summary(answers text[] default '{}')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in to delete your account' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'planned', (select count(*) from public.ventures v where v.planner_id = auth.uid()),
    'crews', (select count(distinct m.venture_id) from public.memberships m where m.account_id = auth.uid()),
    'answers', coalesce((select jsonb_agg(jsonb_build_object('token', t.token, 'name', m.display_name, 'title', v.title) order by v.title, m.display_name)
      from (select distinct x as token from unnest(answers) x) t
      join public.private_access a on a.token_digest = public.token_digest(t.token) and a.purpose = 'member' and a.revoked_at is null
      join public.memberships m on m.id = a.membership_id and m.account_id is null
      join public.ventures v on v.id = m.venture_id), '[]'::jsonb));
end;
$$;

revoke all on function public.deletion_summary(text[]) from public, anon, authenticated, service_role;
grant execute on function public.deletion_summary(text[]), public.start_deletion(), public.delete_account(text, text[]) to authenticated;
grant execute on function public.deletion_status(text), public.delete_answer(text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
