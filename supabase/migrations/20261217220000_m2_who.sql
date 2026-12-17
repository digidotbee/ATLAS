-- M2 part 5: the Planner's Who view (CREW-05, CREW-09) and Review dates' counts per day.
--
-- crew_roster() gives the Planner each active member's name beside their latest answer: the
-- account's own name and photo for members who logged in (listed first), otherwise the name they
-- entered. remove_from_crew() frees the member's spot and revokes their private response access,
-- so their answer leaves every count; with the shared link they can opt in again while joining is
-- open. Planners may read the profile photos of their active members, through signed URLs.
-- crew_counts() gives the spots filled on each of the Planner's Ventures for the Venture cards.
-- No contact details are stored or returned.

create function public.crew_roster(venture uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.ventures v where v.id = venture and v.planner_id = auth.uid()) then
    raise exception 'Only the Planner sees the Crew' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(entry order by (entry->>'logged_in')::boolean desc, entry->>'opted_in_at', entry->>'id')
    from (
      select jsonb_build_object(
        'id', m.id,
        'name', coalesce(nullif(btrim(p.display_name), ''), m.display_name),
        'logged_in', m.account_id is not null,
        'photo_path', p.photo_path,
        'opted_in_at', m.opted_in_at,
        'answered', a.membership_id is not null,
        'days', coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d
          where d.membership_id = m.id), '[]'::jsonb)
      ) as entry
      from public.memberships m
      left join public.profiles p on p.id = m.account_id
      left join public.availability a on a.membership_id = m.id
      where m.venture_id = venture and m.status = 'active'
    ) entries
  ), '[]'::jsonb);
end;
$$;

create function public.remove_from_crew(membership uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  venture uuid;
begin
  select m.venture_id into venture from public.memberships m
    join public.ventures v on v.id = m.venture_id
    where m.id = membership and v.planner_id = auth.uid()
    for update of m;
  if venture is null then
    raise exception 'Only the Planner can remove someone from the Crew' using errcode = '42501';
  end if;
  update public.memberships set status = 'removed', updated_at = now()
    where id = membership and status = 'active';
  update public.private_access set revoked_at = now()
    where membership_id = membership and revoked_at is null;
end;
$$;

-- Spots filled for each of the Planner's Ventures, for the Venture cards (Dot, December 17, 2026).
create function public.crew_counts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(v.id, (select count(*) from public.memberships m
      where m.venture_id = v.id and m.status = 'active')), '{}'::jsonb)
  from public.ventures v where v.planner_id = auth.uid();
$$;

revoke all on function public.crew_roster(uuid), public.remove_from_crew(uuid), public.crew_counts() from public, anon;
grant execute on function public.crew_roster(uuid), public.remove_from_crew(uuid), public.crew_counts() to authenticated;

create policy "Planners read their Crew's profile photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and exists (
    select 1 from public.memberships m join public.ventures v on v.id = m.venture_id
    where v.planner_id = (select auth.uid()) and m.status = 'active'
      and m.account_id::text = (storage.foldername(name))[1]
  ));
