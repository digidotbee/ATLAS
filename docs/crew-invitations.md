# Crew invitations

## What to build

A Planner launches a Venture and taps **Invite your Crew**. Their phone’s share menu opens with a short message and the Venture’s group link, and they send it to the people or group chat they choose in Messages, WhatsApp, Mail or another app. Apps that show link previews show the Venture card. Each guest opens the link in a browser, enters a name and answers without an account. When the date is locked, the Planner taps **Share the date** to send the locked card to the same chat, and each member RSVPs by the **RSVP by** deadline on the Crew entry that holds their availability.

ORIVOIR sends no Crew invitations, neither texts nor emails, and keeps no record of who received the link (D4, decided December 3, 2026). Messages go from the Planner’s own phone and accounts to people they already talk to. Build this in ORIVOIR with React, TypeScript, Supabase and the Cloudflare Worker (D1).

This is the implementation contract for the [living PRD v0.30](prd.md). The [user stories](user-stories.md) define acceptance criteria for each story ID, and the [implementation plan](implementation-plan.md) sets the order: group joining in M2, sharing and the Venture card in M3, Date Lock-In and **RSVP by** in M4. The current wizard previews the invitation and saves the Venture locally, with optional Gist sync. Start with [the wizard](../src/ui/NewTrip.tsx), [the store](../src/state/store.tsx) and [the launch guide](venture-launch.md).

## Planner and guest experience

| Moment | Behavior |
| --- | --- |
| Crew step | In **Crew**, the Planner sets **Max crew opt-ins** and the planning headcount. They pick no people here. |
| Launch | In **Budget & Launch**, preview the Venture card while signed out. Returning from email-code sign-in restores the whole draft and preview. A fixed-date Venture sets **RSVP by** here. **Launch Venture** creates the Venture and offers **Invite your Crew**. A retried launch returns the same Venture. |
| Invite your Crew | After the Planner’s tap, call `navigator.share` with the message and the group URL. The Planner picks the app and the people or group chat. Where `navigator.share` is missing, show ORIVOIR’s own menu: **Copy**, **Email** (a `mailto:` link that opens the Planner’s own email app) and **WhatsApp** (a `wa.me` link with the message). Canceling the share menu is not an error. The action stays on **Who**, so the Planner can share again at any time. Sharing uses no spot and records nothing about recipients. |
| The message | It reads well where no card appears: the title, what to do, the deadline and the link. For example, “Cabin weekend? Pick the dates that work for you by Fri, Dec 11.” |
| The Venture card | The Worker serves preview tags and a card image with only the title, the proposed or locked dates, the deadline and the Planner’s first name. Before lock it reads **Pick your dates by [Opt in by]**; for a fixed or locked date, **Count you in? Respond by: [RSVP by]**. One image serves every recipient, so it is drawn in the Planner’s theme (Storm or Daylight) and date format, saved when they last shared. It never shows Crew names, private links, addresses, the Venture brief, maps or paid links. |
| Arriving | The group landing page shows the Planner, the Venture details and the deadline, with dates in the visitor’s own format. A new visitor enters a name, which is required; when an active member already uses it, suggest an initial and let them keep the name anyway. Then they submit availability on the calendar, **None of these work**, or an RSVP for a fixed date. |
| Crew view | **Who** shows each name beside its latest answer, such as **Linda · Saturday works**, then **Linda · Going** once she confirms. Availability and attendance have separate statuses and counts. ORIVOIR can’t list people who received the link but haven’t answered. |
| Date Lock-In | **Lock this time** asks for **RSVP by**: seven days later by default, and no later than three days before the Venture starts, or the start when that comes sooner. After the lock, **Share the date** opens the share menu with the locked card and a message such as “Cabin weekend is on: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Sat, Dec 19.” on the original group URL. Dismissing it leaves the date locked, and the Planner can share again later. |
| RSVP by | Members can answer or change **Count me in** or **Can’t make it** until the deadline. After it, a member with no RSVP sees **This Venture has departed.** with **Request to follow**, shows as **Didn’t respond**, and their spot opens. **Let back in** makes the entry active again with its earlier answers so they can RSVP. |

Maya shares Cabin Weekend to her family group chat. Linda taps the card, types “Linda” and picks Saturday, and Maya sees **Linda · Saturday works**. Maya locks Saturday with **RSVP by** Saturday, December 19 and shares the date to the same chat. Linda taps **Count me in**, and her row reads **Linda · Going**. Until then her attendance is pending.

## Identity, counts and access

| Link or credential | Scope |
| --- | --- |
| Group link | One forwardable URL per Venture. A new visitor supplies a display name and joins while entry is open. Someone returning with private access resumes their own entry. Every share uses this URL, before and after the lock. |
| Private response access | Issued with a member’s first successful response. Reopening the group link in the same browser restores it, and **Manage my response** restores it on another device. A signed-in account plus the matching credential can upgrade an Attendee to Collaborator. |
| Past Crew invitation | Emailed by ORIVOIR only to an account that consented (M8). See *Returning Crew* below. |
| Viewer follow invitation | Separate expiring, single-use sign-in action delivered to the Viewer’s own email. **Request to follow** can create or sign in the account and submit one pending request. Planner approval grants redacted access in **Following**. An availability or RSVP link can’t sign someone in as a Viewer. Whether the Planner’s private Viewer invitation becomes a share is open until M7 (PRD *Remaining ideation*). |

- Apply one atomic join policy. Previewing, sharing and opening use zero spots. The first successful availability or fixed-date RSVP submission creates one active Crew membership and takes one spot, including an explicit negative answer. Each later response to that Venture updates the same membership.
- Enforce capacity, cutoff, phase and **RSVP by** on the server. A full Venture, the voting cutoff or an early date lock closes new entry. Show the departure screen with **Request to follow** and the message for how joining closed: full, cutoff passed or early lock (PRD *Date Lock-In*). Opted-in members can RSVP after lock until **RSVP by**. Removing a member revokes their manage link and excludes their responses, and a lapsed member is left out of counts until let back in. The group link can admit a fresh opt-in while joining is open.
- A matching display name alone proves nothing. Two people with the same name join as separate members.
- ORIVOIR never reads the Planner’s contacts and stores no Crew phone numbers, email addresses or contact photos. Keep private tokens out of logs, preview metadata and image URLs. Keep display names off the card, previews, third-party analytics, AI inputs and legacy Gist sync.

## Server and data contract

The following names describe responsibilities. Match existing models where equivalent and keep the legacy browser data readable. Keep service-role credentials in Supabase Edge Function secrets and the Worker’s secrets. The Vite client uses scoped public credentials for authorized client operations.

| Record | Fields and constraints |
| --- | --- |
| Venture | Adds **RSVP by** for a fixed or locked date, and the card theme and date format saved when the Planner shares. |
| Private access | Digests of high-entropy tokens scoped to a Venture, a purpose (member, Past Crew invitation, Viewer follow) and a membership or invitation, with revocation and an expiry where applicable. The server validates the scope before reading or changing private data. |
| Membership and responses | One active membership per person who joined through the group link or claimed a Past Crew invitation. Status is active, removed or lapsed. Availability and final attendance each reference that membership. Keep the earlier availability when an RSVP arrives. Keep response credentials out of public projections. Leaving or removal from a main Crew also ends that person’s child-Venture memberships. |
| Past Crew invitation and delivery | M8 only. The invitation records its source gathering and the recipient’s account. The server resolves the email address from that account at send, rechecks consent and blocks, and never shows it to the inviting Planner. Delivery records status, attempts and the provider message ID, and retrying one failure leaves the others alone. |

1. **Launch.** The signed-in Planner sends the draft with a stable operation key. In one database transaction, create or reuse the Venture and its group token, with **RSVP by** for fixed dates. A retried launch returns the original result. Clear the private draft only after the server confirms it is saved.
2. **Share.** The client builds the message from the saved Venture, saves the Planner’s theme and date format for the card, and calls `navigator.share` or opens the fallback menu. Nothing is sent from the server.
3. **Preview.** The Worker answers `/invite/:token` with preview tags and the card image, then hands people on to the React page. It only reads, and never creates or changes anything.
4. **Respond.** On an explicit submission, validate the scope, date state, cutoff, capacity and **RSVP by**, then create the membership and write the answer in one transaction. Repeated submissions, and submissions from two tabs, return the same member. Apply Supabase row-level security and return only role-appropriate fields. The Planner’s browser gets updates through Realtime.
5. **Lock and share the date.** Atomically record the chosen schedule, **RSVP by** and the switch to planning. Build the same card a fixed-date launch would for that schedule. **Share the date** shares the original group URL.
6. **RSVP by passes.** In the Venture time zone, a member with no RSVP lapses: their spot opens and they see the departure screen. **Let back in** makes the entry active again with its earlier answers.

Serve HTTPS invite URLs that work outside a signed-in browser session. The Worker serves the card metadata and image before handing off to the React page, with no Crew name, response, address, brief or private token in metadata or image URLs. Test previews in Messages and WhatsApp on iPhone and Android, in Mail, and a message with no preview. How long each app caches a card, and which image sizes it accepts, are unconfirmed until those tests run.

ORIVOIR doesn’t text or email the Crew. Texts a service sends on a Planner’s behalf to people who never opted in carry legal and carrier risk, and a Planner’s contact list can’t show that those people agreed (general information, not legal advice). WhatsApp business messaging stays off. Revisit only for messages a person asks for themselves, with consent recorded (PRD *Remaining ideation*).

## Build and verification order

| Deliverable | Acceptance examples | Acceptance criteria |
| --- | --- | --- |
| Crew step, draft and launch | Set **Max crew opt-ins** and a planning headcount. Preview signed out, sign in and return to the same draft and preview. A double-tapped launch creates one Venture. A fixed-date launch sets **RSVP by**. | [LAUNCH-04](user-stories.md#launch-04), [LAUNCH-05](user-stories.md#launch-05) |
| Group joining and privacy | Submit the same answer twice and verify one membership. Race two first submissions for the last spot and verify exactly one joins. Two people named Maya join separately. A submission with no name asks for one; a name in use suggests an initial. A preview fetch or email scanner creates no membership or follow request. No table holds a Crew member’s phone number or email address. | [CREW-01](user-stories.md#crew-01), [CREW-02](user-stories.md#crew-02), [CREW-03](user-stories.md#crew-03), [CREW-04](user-stories.md#crew-04), [CREW-05](user-stories.md#crew-05), [CREW-09](user-stories.md#crew-09), [VIEW-01](user-stories.md#view-01) |
| Calendar availability | The Planner proposes June 4–14, 2027 and strikes out June 9. The invite shows the three weeks of June that hold proposed days, and June 1–3, June 9 and June 15–19 show the red X, named "Not proposed", and can't be selected. One guest taps single days, one selects a range, and one taps **Available every day** and then June 12, which saves June 4–8, 10, 11, 13 and 14. Each answer saves as a set of days in the Venture time zone, with one membership per guest. Check keyboard access, the legend, both themes and phone width. | [CREW-06](user-stories.md#crew-06) |
| Invite your Crew and the Venture card | The share call gets the message and the group URL. On a browser without `navigator.share`, the menu shows **Copy**, **Email** and **WhatsApp** with the same text. The card holds only the listed fields, in Storm and Daylight and in month-first and day-first formats. Real phones show the card in Messages and WhatsApp, and a message with no preview still reads well. | [LAUNCH-06](user-stories.md#launch-06), [CREW-07](user-stories.md#crew-07) |
| Date decision, lock and RSVP by | One guest picks Saturday only, one submits **None of these work**, and one only opens the card. Lock Saturday on Saturday, December 12: **RSVP by** offers Saturday, December 19, and the server refuses a date later than three days before the start. Both respondents can RSVP. The nonrespondent sees the departure screen: **This Venture has departed.** if the lock came before the cutoff, **Nothing ventured, nothing gained…** if after. Compare the card and message with a fixed-date launch for the same schedule, including the time zone. **Share the date** reuses the group URL, and dismissing it leaves the date locked. After **RSVP by**, the Saturday-only guest who never RSVPed sees **This Venture has departed.** and shows as **Didn’t respond**; **Let back in** restores her answers and she RSVPs. | [DATE-01](user-stories.md#date-01), [DATE-02](user-stories.md#date-02), [DATE-03](user-stories.md#date-03), [DATE-04](user-stories.md#date-04), [CREW-08](user-stories.md#crew-08) |

Use the repository’s existing unit, build and browser checks as the baseline. Add focused database and Worker tests for concurrency, authorization, the deadline and redaction. Real-device acceptance covers the share menu on iPhone Safari and Android Chrome, the fallback menu on a computer browser without one, and card rendering in Messages, WhatsApp and Mail.

## Source code references

| Reference | Use in ORIVOIR |
| --- | --- |
| MDN Web Share API | `navigator.share` takes a title, text and URL. It needs a secure context and the user’s tap, and rejects with `AbortError` when the person cancels. [Method](https://github.com/mdn/content/blob/main/files/en-us/web/api/navigator/share/index.md) · [Browser support data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json), checked December 3, 2026 |
| Rallly, AGPL-3.0 | Behavioral reference for committing a chosen date. ORIVOIR shares the fixed-date card from the Planner’s phone instead of notifying participants, and implements its card and access rules independently. [Finalize action](https://github.com/lukevella/rallly/blob/7fc62880219d6e82fd904f22730b94bffb5c2d94/apps/web/src/features/poll/components/finalize-poll-dialog.tsx#L706) · [License](https://github.com/lukevella/rallly/blob/7fc62880219d6e82fd904f22730b94bffb5c2d94/LICENSE) |
| OpenInvite, MIT | Reference for rendering an email, recording a provider message ID and handling per-recipient results, for Past Crew invitations (M8). ORIVOIR enforces its own access rules and delivery idempotency. Retain the copyright and permission notice for any adapted source. [Mailer](https://github.com/rayhe/open-invite/blob/0ebc0321aec465eb0eae13b25984eadd7b4d0bbd/functions/index.js#L86) · [License](https://github.com/rayhe/open-invite/blob/0ebc0321aec465eb0eae13b25984eadd7b4d0bbd/LICENSE) |

## Returning Crew and contextual accounts

After a guest response, confirm it and retain private return access. Save to My Ventures is optional. Authenticate at posting or organizing, verify account plus private membership credential, and finish the saved intent exactly once.

Index eligible Past Crew by the specific completed Venture, including child Ventures. Require active invitation permission for that Crew at selection and send. An invitation references an eligible account without disclosing contact details. Withdrawal and blocks suppress future delivery. Deduplicate selected people across sources. A new invitation has fresh capacity and RSVP state. A shared parent Venture never discloses private child participation.

Acceptance: opt into repeat invitations for the sketch walk only, find that Crew from a new draft, revoke before send, and verify no delivery. Repeat with eligible consent and verify one invitation and no automatic membership. [CREW-10](user-stories.md#crew-10) · [FLOW-03](user-stories.md#flow-03).
