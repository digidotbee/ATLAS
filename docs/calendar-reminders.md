# Calendar reminders

**Status: decided December 10, 2026 (implementation plan [D21](implementation-plan.md#decisions-made), PRD v0.33).** Dot proposed calendar reminders on December 4, walked the flow on December 10, and chose to add them with Planner nudges. Stories [CREW-11](user-stories.md#crew-11) and [CREW-12](user-stories.md#crew-12), built in M4 (PRD v0.101, December 29, 2026). Where this guide and the [PRD](prd.md) disagree, the PRD wins.

## Idea

Reminders come from each person’s own calendar app, the way a calendar invitation’s do. ifcancan puts the Venture and its deadlines in the person’s calendar with alarms, and their phone or computer reminds them. ifcancan sends no email, text or push for this, needs no app install, and learns no contact details, so it fits D4.

## What a calendar invitation does that ifcancan can’t

A calendar invitation from Google or Outlook arrives by email to an address the organizer typed, and the calendar adds it and keeps it updated. ifcancan doesn’t know who received the group link and sends no invitation email (D4), so it can’t place anything in someone’s calendar unasked. The person takes one tap, in one of two ways:

| | **Add to calendar** (a file) | **Subscribe** (a calendar feed) |
| --- | --- | --- |
| What it is | A one-time .ics file for this Venture | A calendar URL the person’s calendar app checks for changes |
| After a change, such as the lock or a changed date (D7) | Doesn’t update on its own. Whether a re-downloaded file replaces the old entry is **unconfirmed** and varies by app | Updates by itself the next time the calendar app checks. Apps check on their own schedule, from minutes to many hours (**unconfirmed** until tested) |
| Before the lock | Can only hold the **Pick your dates by** deadline | Shows the deadline, then the locked date when it’s set |
| Alarms | Usually kept (**unconfirmed** per app) | Some apps drop or turn off alarms from subscribed calendars (**unconfirmed** per app) |
| Guests without an account | Works | Works: the feed belongs to the Venture, not to an account |

**Recommendation:** offer both, with **Subscribe** first because it is the closer match to an invitation: the deadline goes in before the lock, then the locked date appears and later changes follow without another tap. **Add to calendar** is the fallback for apps that handle subscriptions poorly.

## What goes in the calendar

- **Pick your dates by:** an event at the deadline, with an alarm at 10 AM the day before. It’s written as the quarter hour that ends at the deadline, so 11:59 PM stays on its own day.
- **The locked or fixed date:** an all-day event across the dates, or a timed event when times are set, with alarms one day before (at 10 AM for an all-day event) and two hours before (timed events only). Several days with a start time and no end time stay all-day.
- **RSVP by:** the same, with an alarm at 10 AM the day before.
- The feed is the same for everyone with the link and holds nothing about any one person.

## Rules

Keep the [Venture supply list](user-stories.md#board-09), claims and packed checks out of feeds and downloads. Claiming or packing an item never schedules a reminder or changes the calendar event.

- **Only card-safe fields** (PRD *The Venture card*): the title, the dates and set times, the deadlines and the Planner’s first name, plus the Venture’s group URL in the description. Never Crew names, a private response link, the brief, an address, a map or a paid link. No organizer or attendee email addresses: files are published, not sent as invitations (`METHOD:PUBLISH`).
- **No location in this draft.** The event links to the Venture, where members see the place. Calendars sync to shared and work accounts, and leaving location out keeps home addresses and their coordinates out of them.
- **Time zone:** each time is worked out in the Venture time zone (D10) and written as an exact moment in UTC, so every calendar app places it alike. An app shows it in the reader’s own time zone.
- **Stable identity:** one UID per Venture and event type, with a higher SEQUENCE on each change.
- **The feed URL:** the Crew’s is the group link followed by `/calendar.ics` (Dot, December 29, 2026). It reveals only what the link already shows, and it can’t be reset apart from the link. The Planner’s has its own random token, stored as a digest: each browser asks for one once and remembers it, and a Venture keeps the newest 20.
- **Nothing behind the address:** a deleted Venture’s feed is an empty calendar, so its events go. If the database can’t answer, the Worker says to try later (503) and calendars keep what they have.
- **Served by** the Cloudflare Worker (D1) that already serves the card, read-only, with caching. Calendar servers fetch it, not people, so a fetch never counts as a visit or takes a spot.

## Where the buttons appear

- On the invitation, as soon as it opens and before anyone answers: **Get a reminder before [the deadline]**, offering **Subscribe** and **Add to calendar** (Dot, December 10). The people who most need the deadline alarm are the ones who haven't answered yet. Tapping it creates no entry, takes no spot and records nothing about the person.
- In the answer’s box once someone is in: **Add to calendar** as a full button under **Saved**, then **Subscribe**, until the Venture starts (Dot, December 31, 2026; the order is Claude’s).
- On the locked card’s page and the Plan Board after the lock: the same, for the dates and **RSVP by**.
- **How each device subscribes:** iPhones, iPads and Macs open their own calendar. Google says its phone apps can’t subscribe to an address ([Google](https://support.google.com/calendar/answer/37100)), so Android gets only the file. Other computers get **Subscribe in Google Calendar**, which opens Google’s page for adding it.
- It sits below the main action, so answering stays the first thing a guest does.
- If its choices open in place, they use the one expanding motion in [design system §10](design-system.md#10-motion).

The button wording is Claude’s and Dot may revise it.

## How it’s built

`calendar_feed` (`20261229060000_calendar_feeds.sql`) returns the fields, `src/domain/calendarFeed.ts` writes the calendar, and the Worker serves it at `/invite/<token>/calendar.ics`, or as a file with `?file`. `src/ui/Reminders.tsx` has the buttons. `planner_calendar` makes the Planner’s address.

## Planner nudges

ifcancan still sends nothing. It reminds the Planner, and the Planner sends the follow-up from their own phone.

- **The Planner’s own calendar.** The Planner’s feed is separate from the Crew’s, with its own token, and adds Planner-only events: **Check in with your Crew** two days before **Pick your dates by** and two days before **RSVP by**, each opening the Venture. The Crew’s feed never holds them.
- **A nudge card on the Venture.** In the two days before **Pick your dates by** or **RSVP by**, the Planner sees a card such as “5 have answered. The last day to pick dates is Friday.” with **Send a reminder**.
- **Fixed messages.** **Send a reminder** offers two or three short messages, such as a friendly heads-up and a last call, each with the deadline and the group link. Claude drafts them and Dot approves them; no AI writes or picks them. The Planner can edit the text in their messaging app before sending.
- **Same share menu.** It opens the share menu **Invite your Crew** uses. A web page can fill in the text but not the recipients, and ifcancan never learns who got the first message, so the Planner picks the group chat again. On most phones it appears among the first suggestions; that is **unconfirmed** until real-device tests.
- **One group reminder before the lock** (Dot, December 10). ifcancan can’t tell who never opened the link, so the reminder goes to the whole group. It never asks for or keeps phone numbers to target people.
- **Names after the lock.** Before **RSVP by**, the card names members who opted in but haven’t RSVPed, such as “Sam and Priya haven’t confirmed.” These are names the Planner already sees on **Who**.
- **After a change.** When the Planner changes a locked date (D7), a **Let your Crew know** card offers the message already written, because subscribed calendars can take hours to refresh. When the Planner cancels the Venture (D22), the same card opens with cancel messages ([CREW-13](user-stories.md#crew-13)).
- The Planner can dismiss a card. Sending or dismissing it records nothing beyond the D15 tap event.

## A cancelled Venture

Decided December 11, 2026 (D22, PRD [Cancelling a Venture](prd.md#cancelling-a-venture)).

- **The feed keeps the events** until the Venture’s original end date (or **Pick your dates by**, before a lock), with the same UID, a higher SEQUENCE, `STATUS:CANCELLED`, the title “Cancelled: [Title]” and no alarms. The prefix is there because some apps may ignore the status and show the event as normal (**unconfirmed** until real-device tests).
- **After that date** the feed returns an empty calendar, so the events disappear on the next refresh.
- **If the Planner deletes their account,** both feeds go empty at once, because “Cancelled: [Title]” would keep the title (Claude’s reading of D14, PRD v0.96). They stay empty. A calendar that hasn’t refreshed since the cancel loses the event without saying why, so **Let your Crew know** is offered first ([Account deletion](account-deletion.md)).
- **The Planner’s feed** drops **Check in with your Crew**.
- **A downloaded file can’t change.** Someone who used **Add to calendar** keeps the old event until they delete it, which is why **Let your Crew know** opens right after a cancel.

## Trade-offs

- **Reach:** the calendar reminds only people who tapped. Someone who never tapped gets no calendar alarm; the Planner’s nudge to the group chat covers them.
- **Delay:** a subscribed calendar may show a lock hours after it happens, and an app may drop alarms. A file is immediate but goes stale. Neither is as reliable as a notification, and that is the price of sending nothing.
- **Cost and risk:** small. No provider, no consent records, no unsubscribe, no new secret. The work is an .ics builder, a Worker route and real-device testing.

## Placement

M4, beside **Lock this date** and **RSVP by**, since that is where the dates and deadlines it carries are built. It adds a Worker route to M4 and a test pass on real devices.

## What must be tested on real devices before it’s promised

Google Calendar (web and Android), Apple Calendar (iPhone and Mac) and Outlook: does a file import with its alarms; does a re-downloaded file update or duplicate; does a subscription keep alarms; how long a subscription takes to show a lock. On iPhone and Android, whether the share menu suggests the group chat the Planner just used. A single report says iPhone Safari ignores an updated file with the same UID ([Apple Developer Forums](https://developer.apple.com/forums/thread/772082)); another says Google Calendar sometimes ignores alarms in an imported file ([Stack Overflow](https://stackoverflow.com/questions/35863320/valarms-from-icalendars-ics-not-being-recognized-by-google-calendar)). Both are unconfirmed.

## What to measure

First-party events with IDs and timestamps only (D15): taps on **Subscribe**, **Add to calendar** and **Send a reminder** per Venture, and the share of those Ventures whose members answer before **Pick your dates by** and RSVP before **RSVP by**.

## Not part of this

Email, texts and push reminders from ifcancan, filling in recipients or a named group chat, storing the Crew’s phone numbers, and native iOS and Android apps.
