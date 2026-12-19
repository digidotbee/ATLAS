-- M3 part 3: link previews for the group link (CREW-07, PRD *The Venture card*).
--
-- invite_preview() is what the /invite/* Worker reads to build a chat app's preview: only the
-- card's preview-safe fields (the title, the Planner's first name, the dates and the deadline) and
-- the theme and date order the Planner shared in. Proposed ranges and struck days come from the
-- Planner's own planning_data, so the card keeps the order they proposed them in; no other part of
-- planning_data leaves the database. No Crew names, private links, addresses, brief, maps or paid
-- links. A preview reads nothing else and changes nothing, so it takes no spot (CREW-07).

create function public.invite_preview(group_token text)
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
    'theme', coalesce(v.card_theme, 'storm'),
    'date_order', coalesce(v.card_date_format, 'month_first')
  );
end;
$$;

comment on function public.invite_preview(text) is
  'The Venture card''s preview-safe fields for a group link (CREW-07); read by the /invite/* Worker.';

revoke all on function public.invite_preview(text) from public;
grant execute on function public.invite_preview(text) to anon, authenticated;
