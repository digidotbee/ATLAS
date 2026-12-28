-- One photo on a Venture's card (CREW-07, PRD v0.92).
--
-- The files live in a private bucket, in the Planner's own folder: the picture as it shows in the
-- card's window, and the whole photo beside it (`-full.jpg`), which only the Planner can read, so
-- **Move** can frame it again. The browser re-saves both as JPEGs, without location or camera data.
-- Anyone holding the group link can read the card's picture and nothing else in the bucket.
--
-- Run after 20261228220000_m4_rsvp_after_lock.sql, and before the client that uses it deploys, which
-- reads the new columns. The client before it keeps working: a save that doesn't mention the photo
-- leaves it as it is.
begin;

alter table public.ventures
  -- `<planner id>/<venture id>/<photo id>.jpg` in the venture-photos bucket, or empty for no photo.
  add column photo_path text,
  -- How far along the photo the window sits, 0 to 100, on the side the window doesn't fill.
  add column photo_position smallint,
  add constraint ventures_photo_path check (
    photo_path ~ ('^' || planner_id::text || '/' || id::text || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$')),
  add constraint ventures_photo_position check (photo_position between 0 and 100);

-- The picture a group link shows. The Worker asks for it, and the policy below checks files against it.
create function public.invitation_photo(group_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select v.photo_path from public.ventures v
    where v.group_token = invitation_photo.group_token and v.launched_at is not null;
$$;

comment on function public.invitation_photo(text) is
  'The card''s photo for a group link (CREW-07), as a path in the private venture-photos bucket.';

revoke all on function public.invitation_photo(text) from public;
grant execute on function public.invitation_photo(text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venture-photos', 'venture-photos', false, 2097152, array['image/jpeg']);

create policy "Planners read their own Venture photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'venture-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Only into a Venture of theirs. No update: a changed photo is a new file.
create policy "Planners add photos to their own Ventures" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'venture-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.ventures v
      where v.planner_id = (select auth.uid()) and v.id::text = (storage.foldername(name))[2]));
-- By the folder alone, so the files of a deleted Venture can still be removed.
create policy "Planners remove their own Venture photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'venture-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- The Worker names the group link in a header, never in an address, where it could be logged.
create policy "A group link shows its Venture's photo" on storage.objects
  for select to anon
  using (bucket_id = 'venture-photos' and name = (select public.invitation_photo(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-invitation-token')));

-- The chat preview's fields, now with the photo. Nothing else changes.
create or replace function public.invite_preview(group_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.ventures%rowtype;
  planner_name text;
  availability jsonb;
  dated boolean;
begin
  select * into v from public.ventures x
    where x.group_token = invite_preview.group_token and x.launched_at is not null;
  if not found then
    return null;
  end if;
  select split_part(btrim(p.display_name), ' ', 1) into planner_name from public.profiles p where p.id = v.planner_id;
  dated := v.status = 'planning' and v.schedule_start_date is not null;
  if not dated then
    availability := jsonb_strip_nulls(jsonb_build_object(
      'proposedRanges', v.planning_data -> 'availability' -> 'proposedRanges',
      'struckDays', v.planning_data -> 'availability' -> 'struckDays'
    ));
  end if;
  return jsonb_build_object(
    'title', v.title,
    'planner', coalesce(planner_name, ''),
    'dated', case when dated then jsonb_build_object(
      'start', v.schedule_start_date, 'end', coalesce(v.schedule_end_date, v.schedule_start_date)) end,
    'availability', availability,
    -- Proposals saved before proposedRanges existed fall back to the chronological runs.
    'runs', case when dated then '[]'::jsonb else coalesce(
      (select jsonb_agg(jsonb_build_object('start', w.start_date, 'end', w.end_date) order by w.start_date)
        from public.candidate_windows w where w.venture_id = v.id), '[]'::jsonb) end,
    'deadline', to_char(
      case when dated then v.rsvp_by else v.opt_in_by end at time zone v.time_zone, 'YYYY-MM-DD'),
    'photo', v.photo_path,
    'theme', coalesce(v.card_theme, 'storm'),
    'date_order', coalesce(v.card_date_format, 'month_first')
  );
end;
$$;

-- The same save, now with the photo, so a photo follows the same rules as any other edit (PRD v0.76).
-- A new Venture has none: its files need the Venture to exist first.
create or replace function public.write_venture(
  payload jsonb, runs jsonb, launching boolean, made_from uuid[] default null, saving_as uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.ventures := jsonb_populate_record(null::public.ventures, payload);
  saved public.ventures;
  previous_runs jsonb;
begin
  if v.id is null or launching is null or jsonb_typeof(runs) is distinct from 'array' then
    raise exception 'Missing Venture ID, operation or proposed dates' using errcode = '22023';
  end if;

  if launching then
    insert into public.ventures (
      id, launched_at,
      title, destination, region, time_zone, schedule_mode, status, schedule_start_date,
      schedule_end_date, schedule_start_time, schedule_end_time, opt_in_by, window_earliest,
      window_latest, ideal_length, length_nights, planning_headcount, max_opt_ins, rsvp_by,
      card_theme, card_date_format, budget_amount, budget_basis, currency, cushion_pct,
      planning_data
    ) values (
      v.id, now(),
      v.title, v.destination, v.region, v.time_zone, v.schedule_mode, v.status,
      v.schedule_start_date, v.schedule_end_date, v.schedule_start_time, v.schedule_end_time,
      v.opt_in_by, v.window_earliest, v.window_latest, v.ideal_length, v.length_nights,
      v.planning_headcount, v.max_opt_ins, v.rsvp_by, v.card_theme, v.card_date_format,
      v.budget_amount, v.budget_basis, v.currency, v.cushion_pct, v.planning_data
    ) on conflict (id) do nothing returning * into saved;

    if not found then
      -- A retried launch returns the original in full, including its original proposal.
      select * into strict saved from public.ventures where id = v.id and launched_at is not null;
      return to_jsonb(saved) || jsonb_build_object('group_budget', public.group_budget(saved));
    end if;
  else
    update public.ventures set (
      title, destination, region, time_zone, schedule_mode, status, schedule_start_date,
      schedule_end_date, schedule_start_time, schedule_end_time, opt_in_by, window_earliest,
      window_latest, ideal_length, length_nights, planning_headcount, max_opt_ins, rsvp_by,
      card_theme, card_date_format, budget_amount, budget_basis, currency, cushion_pct,
      planning_data, revision, photo_path, photo_position
    ) = (
      v.title, v.destination, v.region, v.time_zone, v.schedule_mode, v.status,
      v.schedule_start_date, v.schedule_end_date, v.schedule_start_time, v.schedule_end_time,
      v.opt_in_by, v.window_earliest, v.window_latest, v.ideal_length, v.length_nights,
      v.planning_headcount, v.max_opt_ins, v.rsvp_by, v.card_theme, v.card_date_format,
      v.budget_amount, v.budget_basis, v.currency, v.cushion_pct, v.planning_data,
      coalesce(saving_as, gen_random_uuid()),
      -- A client from before photos doesn't name one, and must not remove it.
      case when payload ? 'photo_path' then v.photo_path else ventures.photo_path end,
      case when payload ? 'photo_path' then v.photo_position else ventures.photo_position end
    ) where id = v.id and launched_at is not null and (made_from is null or revision = any (made_from))
    returning * into saved;

    if not found then
      select * into saved from public.ventures where id = v.id and launched_at is not null;
      if found then
        return to_jsonb(saved) || jsonb_build_object('group_budget', public.group_budget(saved), 'outdated', true);
      elsif made_from is null then
        raise exception 'This Venture isn''t in your account' using errcode = 'P0002';
      end if;
      return jsonb_build_object('gone', true);
    end if;
  end if;

  -- The row lock covers the comparison and window changes through commit. Skip unchanged
  -- windows using the actual server state, even if another tab edited them since the last read.
  select coalesce(jsonb_agg(jsonb_build_object('start', start_date, 'end', end_date)
                            order by start_date, end_date), '[]'::jsonb)
    into previous_runs from public.candidate_windows where venture_id = saved.id;
  if runs is distinct from previous_runs then
    perform public.set_proposed_dates(saved.id, runs);
  end if;

  return to_jsonb(saved) || jsonb_build_object('group_budget', public.group_budget(saved));
end;
$$;

commit;
