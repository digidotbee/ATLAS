# Pilot measures

How the [R1 target](prd.md#pilot-targets) is measured (D15, PRD v0.109). Dot chose a usage events table on December 31, 2026, over reading only what the app already saves.

## Two sources

- **Spots filled** comes from the Crew itself, with `spots_taken`, as **Who** counts it. An event holds no number of people, so it can't say how many spots an answer filled.
- **Usage events** say what happened and when: how soon people answer after the first share, and whether anyone uses the calendar and reminder buttons.

## What an event holds

An ID, the event's name, the Venture's ID, the time and, for an answer, the entry's ID. No name, number of people, account, address or contact details.

| Event | When | Whose |
| --- | --- | --- |
| `venture_shared` | The Planner shares for the first time | Venture only |
| `joined` | Someone's first answer takes a spot | The entry |
| `availability_submitted` | Days are saved, the first time or changed | The entry |
| `rsvp_submitted` | An RSVP is saved, the first time or changed | The entry |
| `subscribe_tapped`, `add_to_calendar_tapped` | A tap on the invitation. The Planner's own calendar isn't counted | Venture only |
| `reminder_tapped` | The Planner taps **Send a reminder** | Venture only |

Taps never say who tapped, because the invitation's calendar buttons record nothing about the person ([CREW-11](user-stories.md#crew-11)). Opening the invitation isn't recorded.

## Starting and ending the pilot

Nothing is recorded until the pilot has dates. After the privacy policy is published and before the first invitation, Dot runs this in the production project's SQL Editor, with the real dates:

```sql
insert into public.pilot (starts_at, ends_at) values ('2027-01-15', '2027-04-15');
```

To end it sooner or later: `update public.pilot set ends_at = '…';`. **Once it ends, the cleanup Worker's next run, within a minute, deletes every event,** and nothing more is recorded. Save the last totals before then. Without the [cleanup Worker](account-deletion.md#setting-up-the-cleanup-worker) nothing is deleted.

## Each week

Run these in the SQL Editor and save the rows. They're totals, with no names or IDs.

| Report | What it says |
| --- | --- |
| [`pilot_spots.sql`](../supabase/reports/pilot_spots.sql) | Spots filled, spots available, the percentage and whether it meets 55% |
| [`pilot_events.sql`](../supabase/reports/pilot_events.sql) | How many of each event, by week |
| [`pilot_reminders.sql`](../supabase/reports/pilot_reminders.sql) | The share who RSVPed, in Ventures with a calendar or reminder tap and without |

Save them weekly, because the count can fall later: a deleted account takes its Ventures and answers with it, and a missed RSVP gives its spot back.

## What to know when reading them

- **Can't make it** and **None of these work** hold a spot, so they count as filled. `filled_but_cant_come` counts them beside the total.
- A guest who answers again from another browser is a second entry, and counts twice.
- A Venture nobody shared doesn't count. A cancelled one does **(Claude)**.
- The row for Ventures closed to new answers is the fairer one, since a Venture shared yesterday is still filling **(Claude)**.

## Deleting

Deleting an answer or an account clears the IDs from its events, the Venture's too, and leaves what happened and when ([Account deletion](account-deletion.md), point 8). A deleted Venture clears its ID from the rest.
