-- M2 part 4: the invitation page's reads (CREW-01, CREW-02, CREW-04).
--
-- The group link reads only preview-safe fields through invitation(): the title, the Planner's
-- first name, the proposed dates, the length, Opt in by and whether joining is open. No Crew
-- names leave the database; name_in_use() answers only yes or no, so a new visitor can be
-- offered an initial. my_response() restores a member's own entry from their private token.

create function public.invitation(group_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  active_count integer;
  state text;
  planner_name text;
  mine jsonb;
  account uuid := auth.uid();
begin
  select * into v from public.ventures x
    where x.group_token = invitation.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  select count(*) into active_count from public.memberships m where m.venture_id = v.id and m.status = 'active';
  state := case
    when v.max_opt_ins is null then 'not_open'
    when v.schedule_mode <> 'decision' or v.status <> 'voting'
      or (v.opt_in_by is not null and now() >= v.opt_in_by) then 'closed'
    when active_count >= v.max_opt_ins then 'full'
    else 'open'
  end;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  if account is not null then
    select jsonb_build_object('name', m.display_name, 'days',
        coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
      into mine
      from public.memberships m where m.venture_id = v.id and m.account_id = account and m.status = 'active';
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'time_zone', v.time_zone,
    'length_nights', v.length_nights,
    'opt_in_by', v.opt_in_by,
    'state', state,
    'limit', v.max_opt_ins,
    'runs', coalesce((select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
      from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb),
    'mine', mine
  );
end;
$$;

create function public.name_in_use(group_token text, display_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m join public.ventures v on v.id = m.venture_id
    where v.group_token = name_in_use.group_token and v.launched_at is not null and m.status = 'active'
      and lower(m.display_name) = lower(btrim(name_in_use.display_name))
  );
$$;

-- A member's own entry, from their private response token: the name and the days they offered.
create function public.my_response(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', m.display_name, 'status', m.status, 'days',
      coalesce((select jsonb_agg(d.day order by d.day) from public.availability_days d where d.membership_id = m.id), '[]'::jsonb))
  from public.private_access a
  join public.memberships m on m.id = a.membership_id
  where a.token_digest = public.token_digest(my_response.token) and a.purpose = 'member' and a.revoked_at is null;
$$;

revoke all on function public.invitation(text), public.name_in_use(text, text), public.my_response(text) from public;
grant execute on function public.invitation(text), public.name_in_use(text, text), public.my_response(text) to anon, authenticated;

-- The Planner reads the group link's token with the Venture (row-level security already applies).
