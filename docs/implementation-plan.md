# ifcancan implementation plan · MVP v1.0

**Draft 0.12 · December 13, 2026 · for the [living PRD v0.41](prd.md) and its [51 MVP user stories](user-stories.md)**

This plan turns the PRD into an ordered build. Every user story is assigned to exactly one milestone, every milestone lists what it depends on, and every decision the PRD leaves open is named with a recommendation and the milestone it blocks.

- **The PRD wins.** If this plan and the PRD disagree, the PRD is right, and this plan is corrected in the same change.
- **A story is done** when every bullet under it in [user stories](user-stories.md) passes and at least one automated check named with the story ID covers each bullet. Real-device checks are listed where automation can't reach.
- **Nothing here starts until the decisions marked as blocking a milestone are made** (section 4).

## 1. Baseline

**Update for PRD v0.41.** The wizard is two steps, **Set the Scene → Schedule**, and launch opens the board led by **Invite your Crew** (December 13): M2 removes the Crew and **Budget & Launch** steps instead of building a Crew step, and M3’s share panel asks for **Max crew opt-ins** and fixed-date **RSVP by**. **For PRD v0.40:** email-code sign-in, browser import and path routing are on main (#76, #81 and #82). [#84](https://github.com/digidotbee/ATLAS/pull/84) adds Google sign-in and account-first invitations to the R1 requirements. Implementation follows in M2. Hosted readiness is tracked in the [handoff](handoff.md). Dot approved an early [Planner board](plan-board.md) with local questions and claims. This delivers part of D8 ahead of M5. M2 through M4 and the remaining M5 checks still stand. A Planner-only save cannot authorize shared votes or claims.

**Original baseline.** Measured on `main` at `9d8356d` (December 3, 2026):

- **What exists:**
  - a single-user planner that saves to the browser, with optional private GitHub Gist sync
  - the four-step creation wizard
  - the original ATLAS planning tabs: Shape it, When & how long, Explore, Itinerary
  - the budget engine
  - the Budget pill and Budget view
  - the Venture time zone (D10), set in Set the Scene and Venture settings and saved in the browser
  - single evenings that run past midnight (#49)
  - the WILDSTROM visual release (#56, #57) and CSS architecture (#58): canonical tokens in `src/wildstrom/tokens.json`, ordered modules imported by `src/theme.css`, `npm run check:design` and a CI parity test against the deployed look
  - the M1 database: `supabase/` with the `ventures` and `candidate_windows` migration, row-level security and CI checks (#51); hosted `orivoir-dev` and `orivoir-staging` projects exist, with no migrations deployed yet
  - 119 unit tests, 22 browser tests (14 flows and 8 WILDSTROM parity checks) and 36 database checks
- **What doesn't exist:** a running backend, accounts, invitations, Crew, voting, a Plan Board, or Viewers. The stack is Vite, React, TypeScript and hand-written WILDSTROM CSS. The app doesn't call Supabase yet, and there is no Tailwind or map library.
- **Stories already done:** [LAUNCH-01](user-stories.md#launch-01) and [BUDGET-01](user-stories.md#budget-01).

## 2. The plan at a glance

| Milestone | Goal | Stories it closes | Needs | Size |
| --- | --- | --- | --- | --- |
| **M0** · Done | Homepage entry and budget target | LAUNCH-01, BUDGET-01 | — | — |
| **M1** · Done · Foundation | Domain and routes, Supabase, Planner sign-in, Ventures in the cloud | none (enables everything) | D1, D2, D3, D9, D10 | L |
| **M2** · Done · Crew and joining | The group link, account-free calendar answers, capacity, **Who** | LAUNCH-03, LAUNCH-04, CREW-01, CREW-02, CREW-04, CREW-05, CREW-06, CREW-09 | M1, D5, D12 | L |
| **M3** · In progress · Sharing and the Venture card | **Launch Venture**, **Invite your Crew** from the Planner’s own phone, and the Venture card in link previews. ifcancan sends nothing. | LAUNCH-05, LAUNCH-06, CREW-07 | M2, D1 | M |
| **M4** · Date Decision and Lock-In | Ranked stretches, overlap heatmap, cutoff, **Lock this date**, **RSVP by**, RSVP, calendar reminders and Planner nudges, cancelling a Venture | DATE-01, DATE-02, DATE-03, DATE-04, CREW-08, CREW-11, CREW-12, CREW-13, CREW-14 | M3 | L |
| **M5** · Plan Board | Decisions, Venture brief, ideas, 👍 support, alternative plans, lock to itinerary, map pin, booking click-out, Collaborators and gear | LAUNCH-02, CREW-03, BOARD-01–09, FLOW-02 | M4, D8, D11 | XL |
| **M6** · Shared Budget | Running cost, confirmed vs. estimated, quantities, scope, average | BUDGET-02, BUDGET-03, BUDGET-04, BUDGET-06, FLOW-01 | M5 | M |
| **M7** · Follow | **Request to follow**, approval, **Following**, redacted reads | VIEW-01–03 | M5 | M |
| **M8** · Child Ventures | Side plans for part of the Crew, linked itinerary and cost, invitations from Past Crew | CHILD-01–03, BUDGET-05, FLOW-03, CREW-10 | M6, M7 | M |
| **M9** · Gemini pilot | Private AI dinner ideas inside the Plan Board | PILOT-01–03 | M5, D13 | M |

The size labels are relative (S, M, L, XL) and are not time estimates. Each milestone ships as several small pull requests, each one verified and deployable.

**Releases**

| Release | Milestones | What a group can do | Pilot measure |
| --- | --- | --- | --- |
| **R1 · Gather and pick a date** | M1–M4 | Invite people by sharing the Venture from the Planner’s phone; collect availability; lock a date; RSVP by a deadline | Spots filled out of **Max crew opt-ins**, which every Venture now has (target 55%). ifcancan no longer knows how many people received the link (D4), so this replaces “share of invitees”. |
| **R2 · Plan together** | M5–M6 | Suggest and decide where to eat and stay; compare alternative plans; see the shared budget | Planners who start another Venture within 45 days (target 35%). Also reported, as evidence for D17: the funnel from **Find a table** searches opened to ideas with origin `search`, locked and marked **Booked**, plus how often a locked option’s booking link is opened ([BOARD-03](user-stories.md#board-03), [BOARD-07](user-stories.md#board-07)). |
| **R3 · MVP v1.0 complete** | M7–M9 | Followers, side plans, invitations from Past Crew, AI dinner ideas | Completed Shared Ventures per Active Household |

```mermaid
flowchart LR
  M0[M0 Done] --> M1[M1 Foundation]
  M1 --> M2[M2 Crew and joining]
  M2 --> M3[M3 Sharing and the Venture card]
  M3 --> M4[M4 Date Decision and Lock-In]
  M4 --> M5[M5 Plan Board]
  M5 --> M6[M6 Shared Budget]
  M5 --> M7[M7 Follow]
  M6 --> M8[M8 Child Ventures]
  M7 --> M8
  M5 --> M9[M9 Gemini pilot]
```

**Why this order:**
- M1–M4 follow the build order in [Crew invitations](crew-invitations.md) and [Venture launch](venture-launch.md).
- The Plan Board comes before Follow because Viewers need a plan to read, and the redaction rules depend on Plan Board data such as lodging addresses.
- Child Ventures come late because they need the Plan Board, the shared budget and membership rules.
- The Gemini pilot is optional and stands alone once the Plan Board exists.

## 3. Story traceability

Every one of the 51 MVP stories appears here exactly once. The three PAID stories after MVP v1.0 are listed separately below the table.

| Story | Milestone | What remains |
| --- | --- | --- |
| [LAUNCH-01](user-stories.md#launch-01) | M0 | Done |
| [LAUNCH-02](user-stories.md#launch-02) | M5 | A fixed-date launch opens the Plan Board in **planning**. The RSVP card itself ships in M2. Evenings past midnight (PRD v0.25) are built in the browser now. |
| [LAUNCH-03](user-stories.md#launch-03) | M2 | Done (M2 complete, December 17, 2026). Built: open in **voting** on the board with **Review dates**; the Venture card and group link ask for availability. PRD v0.57 adds **Let your Crew know** after **Save proposed dates**, built with M4's change of date |
| [LAUNCH-04](user-stories.md#launch-04) | M2 | Done (M2 complete, December 17, 2026). Built: **Max crew opt-ins**, required before the link is first shared and counted from first responses through the group link, kept separate from the planning headcount (**Add adults and children** on the board) |
| [LAUNCH-05](user-stories.md#launch-05) | M3 | Built (#100); closes with M3's real-phone checks. **Launch Venture** at the end of Schedule, then the board led by **Invite your Crew** and its share panel; the draft survives sign-in; a retried launch returns the same Venture; **Log in** on the homepage |
| [LAUNCH-06](user-stories.md#launch-06) | M3 | Built (#100); closes with M3's real-phone checks. **Invite your Crew** through the phone’s share menu; **Copy invite**, **More apps** and **Email** on a computer; only the link, whose preview shows the title in its picture and who invited you and the deadline under it (PRD v0.54), with the dates kept in **Email**; no recipient recorded |
| [CREW-01](user-stories.md#crew-01) | M2 | Done (M2 complete, December 17, 2026). Built: group link landing and account-free joining; **Give [Planner] your name** with the answer, then **Log in or sign up** (PRD v0.71): the name is required, a name in use suggests an initial, and logging in or signing up returns with name and photo filled in and links the entry. **Saved. [Planner] can see your answer.** after an answer saves (PRD v0.60) |
| [CREW-02](user-stories.md#crew-02) | M2 | Done (M2 complete, December 17, 2026). Built: **Responding as [name]**, **Manage my response**, same-name members; logging in from a closed invitation (PRD v0.67, #131) |
| [CREW-03](user-stories.md#crew-03) | M5 | **Send [Planner] a request to be a Collaborator?** after a logged-in answer, the Planner’s **Approve** or **Not now**, and guest-entry linking. It closes when Collaborator actions exist.. With it, after a guest answers, invite them to make an account (Dot, December 23, 2026, PRD v0.60) |
| [CREW-04](user-stories.md#crew-04) | M2 | Done (M2 complete, December 17, 2026). Built: atomic last-spot join; **This Venture is full.** with **Ask for a spot** for accounts, the emails it sends, and **Open Plan Board** for the Planner (PRD v0.67, #131); notices on **Home** (PRD v0.68) |
| [CREW-05](user-stories.md#crew-05) | M2 | Done (M2 complete, December 17, 2026). Built: **Who** view, **5 of 6 spots filled**, **Remove from Crew**, raising the limit; **Make room** for someone who asked (PRD v0.67, #131) |
| [CREW-06](user-stories.md#crew-06) | M2 | Done (M2 complete, December 17, 2026). Built: calendar answer: ranges (a single day is two taps), a tap on a selected day clears it, or **Available every day** then the days I can't make; days not proposed are quieter and can't be chosen (PRD v0.53; the red X retired) |
| [CREW-07](user-stories.md#crew-07) | M3 | Built (#101, #102; the shorter preview line, PRD v0.58); closes with M3's real-phone checks. The Venture card from the Worker, a 35 mm slide in the Planner’s date format (PRD v0.71), with only preview-safe fields and no shape touching the text; a tap opens the Venture; a preview or open takes no spot |
| [CREW-08](user-stories.md#crew-08) | M4 | Partly built: a fixed date's first **Invite your Crew** asks for **RSVP by** (#100), fixed-date RSVPs close at it (#104), and **Lock this date** sets it, checked by the database (M4 part 3). M4 part 4 adds the lapse, **Didn’t respond** and **Let back in** (`20261224160000_m4_rsvp_lapse.sql`). PRD v0.68 adds asking to come back (`20261224233000_m4_ask_to_come_back.sql`). Remaining: **Request to follow** on that screen (M7) |
| [CREW-09](user-stories.md#crew-09) | M2 | Done (M2 complete, December 17, 2026). Built: **Linda · Saturday works**; members who logged in listed first; no contact details from the Planner’s phone; separate statuses |
| [CREW-11](user-stories.md#crew-11) | M4 | **Get a reminder before [Opt in by]** on opening, before answering; **Subscribe** (feed from the Worker) and **Add to calendar** (.ics); alarms before **Opt in by**, the locked dates and **RSVP by**; card-safe fields only, Venture time zone; real-device tests |
| [CREW-12](user-stories.md#crew-12) | M4 | Planner-only feed events; the nudge card with **Send a reminder** and fixed messages through the share menu; names before **RSVP by**; **Let your Crew know** after a D7 change |
| [CREW-13](user-stories.md#crew-13) | M4 | Planner-only **Cancel Venture** with **Cancel this Venture?** (lists **Booked** options; final); side plans named in the panel and cancelled in the same save, each side-plan Planner with their own **Booked** list and **Let your Crew know**; **Let your Crew know** with fixed messages; **[Title] was cancelled.** on every link; answers refused at the server; **Cancelled** card; feed events marked cancelled without alarms until the original end date |
| [CREW-14](user-stories.md#crew-14) | M4 | **Delete account** with confirmation; a Planner cancels live Ventures first; removal from every Crew; email, name and sign-in deleted |
| [DATE-01](user-stories.md#date-01) | M4 | Done in M4 part 2 (December 23, 2026), and PRD v0.63 makes the counts per day the calendar the Planner locks from: on **Review dates**, **Who can make it?** opens into the card (PRD v0.59): the counts per day with the open stretch ringed, the three best stretches of the length below them, ranked and summarized as the story reads (tapping one shows who can make which days), the time left to opt in, and **See who**, which opens each answer as a pill (**No answer yet** apart from **None of these work**). Answers refresh when the tab comes back into view (no push yet) |
| [DATE-02](user-stories.md#date-02) | M4 | Server cutoff, move the cutoff, revise options, timed-out departure message |
| [DATE-03](user-stories.md#date-03) | M4 | Built: **Change the date** (D7) and **Let your Crew know** (PRD v0.57); **Lock this date** with **RSVP by**, **Share the date**, the early lock's departure message and the heatmap in the change panel (M4 part 3, PRD v0.61). Remaining: a cancelled Venture hides **Change the date** (with CREW-13), side plans (CHILD-03, M8), and the iPhone check that a shared locked date draws a fresh preview |
| [DATE-04](user-stories.md#date-04) | M4 | Built: **Count me in** / **Can’t make it** for the whole Venture (D6) from the original link, on a fixed date (#104) and after **Lock this date** (M4 part 3), changeable until **RSVP by**, with the lapse and **Let back in** (CREW-08, M4 part 4) |
| [VIEW-01](user-stories.md#view-01) | M7 | **Request to follow** from the departure screen, a group link and private email |
| [VIEW-02](user-stories.md#view-02) | M7 | Approve, decline, revoke |
| [VIEW-03](user-stories.md#view-03) | M7 | **My Ventures → Following**; redacted, read-only plan |
| [BOARD-01](user-stories.md#board-01) | M5 | **+ Add to the Venture**, editable prompts, Food, overnight Stay, day or **Whole Venture**, direct entries, optional questions and **+ Add an idea** |
| [BOARD-02](user-stories.md#board-02) | M5 | **Add Idea** form: manual entry, link, or provider JSON; carousel |
| [BOARD-03](user-stories.md#board-03) | M5 | Inherited dates and limits; **Find a table** on **Food → Eat out** decisions (an OpenTable search ifcancan builds, unpaid until D17) |
| [BOARD-04](user-stories.md#board-04) | M5 | 👍 support, including Attendees with no account |
| [BOARD-05](user-stories.md#board-05) | M5 | Direct **Lock it in** or **Lock this option** on a question, then an immediate itinerary update |
| [BOARD-06](user-stories.md#board-06) | M5 | Exact time / window / **Time TBD**, location with **Open in Maps**, map pin on **Show map**, **Drop a pin** before any geocoder, **Booked** with one reminder |
| [BOARD-07](user-stories.md#board-07) | M5 | Open a locked option’s provider page; record the D15 click-out event and change nothing else |
| [BOARD-08](user-stories.md#board-08) | M5 | Venture brief the Planner edits and the crew sees; kept from Viewers and every message; print shows the feel line; imported answers as a Planner-only draft |
| [BOARD-09](user-stories.md#board-09) | M5 | **What to bring**, shared quantities, Crew claims and releases, **Bring your own**, private packing and print redaction |
| [BUDGET-01](user-stories.md#budget-01) | M0 | Done. The server moves in M1 and is regression-tested there. |
| [BUDGET-02](user-stories.md#budget-02) | M6 | Price and basis on cards; **Adds $120 to the plan** |
| [BUDGET-03](user-stories.md#budget-03) | M6 | Quantity override; **4 tickets confirmed** and the gap. The first bullet shipped in #31. |
| [BUDGET-04](user-stories.md#budget-04) | M6 | Confirmed replaces estimate once; **Cost TBD**; **Free**; over target |
| [BUDGET-05](user-stories.md#budget-05) | M8 | Scope and average per person in M6. Linked child costs close it in M8. |
| [BUDGET-06](user-stories.md#budget-06) | M6 | **All selected costs confirmed** |
| [CHILD-01](user-stories.md#child-01) | M8 | Start a child Venture as a Collaborator |
| [CHILD-02](user-stories.md#child-02) | M8 | Invite a subgroup; separate RSVPs; leaving the main Crew ends side-plan membership |
| [CHILD-03](user-stories.md#child-03) | M8 | Approved summary on the main itinerary; changes flow through |
| [PILOT-01](user-stories.md#pilot-01) | M9 | Planner key, per-Venture Collaborator access, limit, usage |
| [PILOT-02](user-stories.md#pilot-02) | M9 | **Find dinner ideas**; privacy-filtered context; schema-validated drafts |
| [PILOT-03](user-stories.md#pilot-03) | M9 | **Suggest to crew**; failures create no cards |
| [FLOW-01](user-stories.md#flow-01) | M6 | Compare alternatives, lock a date in either order, retain ideas and count only selected costs. |
| [FLOW-02](user-stories.md#flow-02) | M5 | Verify duration first, Planner override and completed responses. |
| [FLOW-03](user-stories.md#flow-03) | M8 | The Collaborators-only screen for ideas (built in M5) and side plans; log in returns to the same place with the request ready; cancel and retry give one link and at most one request |
| [CREW-10](user-stories.md#crew-10) | M8 | Test subgroup isolation, consent only with an account, withdrawn consent, a per-person block, deduplication, hidden destinations and fresh RSVP. |

**After MVP v1.0, gated by D17.** These stories aren't scheduled and aren't counted in the 51.

| Story | Milestone | What remains |
| --- | --- | --- |
| [PAID-01](user-stories.md#paid-01) | None (D17) | Placement only on ifcancan-built links such as **Find a table**, and on dining, lodging and activity booking links; the **Paid link** label on cards and the print one-sheet; click-ID-only tracking; partners named in the privacy policy |
| [PAID-02](user-stories.md#paid-02) | None (D17) | Order, support, locked choice, budget, search buttons and Gemini drafts unchanged by commission |
| [PAID-03](user-stories.md#paid-03) | None (D17, D19) | Pasted links never rewritten; paid links only on links ifcancan builds |

**PRD MVP acceptance checks** ([PRD](prd.md#mvp-acceptance-checks)) and where each one first passes:

| Check (short) | Milestone |
| --- | --- |
| $150 per person survives a headcount change | M0 (done) |
| **Start a Venture** opens **Set the Scene** | M0 (done) |
| Wizard order; **Launch Venture**, then **Invite your Crew** | M3 |
| Signed-out Planner signs in and returns to the same draft and preview | M3 |
| **Invite your Crew** opens the phone’s share menu, or **Copy invite**, **More apps** and **Email** on a computer; nothing sent or recorded; replays deduplicated | M3 |
| The Venture card’s fields, theme, waves clear of the text, and group URL; previews take nothing; a missing name is asked for and a name in use suggests an initial | M3 (name rules in M2) |
| Two same-name members; same-browser restore; manage link on another device | M2 |
| Attendee availability, RSVP and 👍 without an account; Collaborator-only ideas and child Ventures; becoming a Collaborator takes the Planner’s approval; account linking keeps everything | M5 (child part in M8) |
| Two simultaneous submissions for the last spot admit exactly one | M2 |
| Remove from Crew; raising the limit frees capacity | M2 |
| Stale tab after cutoff or early lock; extending the cutoff reopens voting | M4 |
| Zero, partial or tied replies leave the date pending until locked | M4 |
| June 4–14 with June 9 struck out: the weeks shown, the days not proposed, **Available every day** then June 12 | M2 |
| June 11–13: **4 for all 3 days · 1 for Saturday only**, then **5 for all 3 days** | M4 |
| RSVP on the same link; availability leaves attendance pending | M4 |
| Fixed-date launch and Lock-In produce the same card, with a lock and **The date is set.** on a locked one (PRD v0.61); **Share the date** reuses the group URL, appears only after the lock is saved, and shows **Not shared yet** until shared | M4 |
| **RSVP by**: a December 12 lock defaults to December 19, the three-day limit, lapse, **Didn’t respond** and **Let back in** | M4 |
| One RSVP for the whole Venture; **Change the date** resets every RSVP and offers **Let your Crew know** | M4 |
| Venture brief reaches the crew, never Viewers or messages; imported answers stay a Planner-only draft | M5 (Viewer part re-verified in M7) |
| Direct itinerary without a poll, optional potluck suggestions and Attendee votes | M5 |
| Split gear claims, last-unit concurrency, private packing and anonymous quantities on print | M5 (verify Viewer exclusion again in M7) |
| A follow link opens **Request to follow**; a **Request to follow** email preview takes nothing; one tap shows **Request sent** | M7 |
| Group-link follow, signed in and signed out; approval; revocation | M7 |
| Viewers can't change anything or see redacted fields | M7 |

## 4. Decisions needed

These are the decisions only Dot can make, with Claude's recommendation for each. The ones that block M1 come first.

| # | Decision | Recommendation | Blocks |
| --- | --- | --- | --- |
| D1 | **Domain and hosting.** The group link needs a path URL (`/invite/:token`) on HTTPS. Message previews also need per-Venture card metadata and a card image served before the React app loads, which GitHub Pages can't do. | **Decided November 21, 2026:** `orivoir.com` (registered at GoDaddy), hosted on Cloudflare. Cloudflare serves the app's static files free at any traffic level, and a Worker serves the invite previews. DNS moves to Cloudflare's nameservers; GoDaddy stays the registrar. Move to Workers Paid ($5 per month) before the first real invitation, so preview requests are never refused at the free limit. Keep GitHub Pages until the move. | M1 |
| D2 | **Supabase plan and environments** | Free projects for development and staging during M1–M2. Production on the Pro plan ($25 per month per organization) before the first real invitation, because free projects pause after a week of inactivity, which would break live invite links. Tests run against a local Supabase in CI. | M1 |
| D3 | **Email provider** for sign-in codes and later emails | One transactional provider for both: SMTP for Supabase Auth, its API for other email. Supabase's built-in email is for testing only and sends only to the project team's addresses. Choose one that supports a verified sending domain (SPF, DKIM, DMARC). **Decided November 23, 2026: Resend.** **Narrowed December 3, 2026:** ifcancan sends no invitation emails (D4), so in R1 Resend sends only sign-in codes. **Widened December 24, 2026** (PRD v0.67): it also emails a Planner when someone asks for a spot, and that person if they choose. Later it sends Past Crew invitations to consenting accounts (M8) and the **Request to follow** sign-in email a signed-out visitor asks for (M7). Viewer invitations are shared by the Planner, not emailed. | M1 (sign-in for anyone but Dot); M7, M8 |
| D4 | **Whether ifcancan sends Crew invitations** (was *SMS route and sending identity*) | **Decided December 3, 2026** (PRD v0.30): ifcancan sends no Crew invitations, neither texts nor emails. The Planner shares the Venture from their own phone with **Invite your Crew**, and **Share the date** after the lock. Texts a service sends on a Planner’s behalf to people who never opted in carry legal and carrier risk (in the US, the TCPA; toll-free verification asks for proof of opt-in), and a Planner’s contact list can’t show that consent. This is general information, not legal advice. Carrier registration, a texting number and SMS opt-in records are no longer needed, and WhatsApp business messaging stays off. The November 23 choice to sit under a registered business stands for D14 and D20. | None |
| D5 | **How the Crew gives availability** (PRD *Date Lock-In*) | **Decided November 26, 2026** (PRD v0.27). The Planner proposes one or more date ranges in **Schedule** and can strike single days out. The proposal spans at most 92 days. The length is optional, **One day or evening** or **N nights**, and a stretch of that length can start on any proposed day. The Crew answers on calendars of the proposed dates, showing only the weeks that hold them, with a red X on days that aren't proposed: tap single days, a range, or **Available every day** and then the days they can't make. The answer saves as a set of days. M2 builds the calendar answer (CREW-06 moved from M4); M4 ranks the stretches. No partial availability within a single day in MVP. When & how long stays an optional Planner helper under D8. The earlier recommendation, pre-cut windows (each Friday–Sunday, starts each Friday and Saturday, about 8 options), is withdrawn. | M2 |
| D6 | **Attendance after lock and guest visibility** (PRD [Date Lock-In](prd.md#date-lock-in)) | **Decided December 11, 2026** (PRD v0.36). One RSVP covers the whole Venture; responders can’t choose part of it. Days a person offered stay visible to the Planner as context. Opted-in Crew members see the full Plan Board and itinerary, minus the Planner's private contact data. Viewers get the redacted plan (M7). **Count me in for some days** is in the PRD *Icebox*. | M4 |
| D7 | **Changing a locked date** (PRD [Date Lock-In](prd.md#date-lock-in)) | **Decided December 11, 2026** (PRD v0.36). The Planner can **Change the date** until the Venture starts. Memberships and availability are kept, every RSVP resets to pending with a new **RSVP by**, and **Let your Crew know** shares the new date. Lapsed members stay lapsed until **Let back in**. Child Ventures follow the existing CHILD-03 review rule. | M4 |
| D8 | **What happens to the original single-user tabs** | **Revised December 12, 2026.** Both schedules open the [Plan Board](plan-board.md). **Review dates** opens Date Decision with an optional Planner date helper (D5). **Edit Venture** opens details inline. **Lock it in** adds a direct choice without a vote. A question allows ideas and support, then **Lock this option**. Existing options remain independent. Keep imported Shape it answers as private drafts under section 5.5. Keep travel legs private until Transit. The planned **Add Idea** form and Gemini pilot replace the copy-and-paste research helper. Keep **Print one-sheet** in the actions menu. | M5 |
| D9 | **Ventures already saved in browsers, and Gist sync** | Launching requires sign-in, as the PRD says. On first sign-in, offer to import the Ventures saved in this browser; nothing is imported without the Planner confirming. After import, the cloud is the source of truth. Gist sync becomes export-only, then is removed after R1. Keep the JSON backup. Private contact data never goes to the Gist. | M1 |
| D10 | **Venture time zone** | Default to the Planner's device time zone, editable under Set the Scene. Store it as an IANA name, with all instants as time-zone-aware timestamps (PRD *Routing and data*). The browser side shipped November 23, 2026 (#43): Ventures keep a zone and clock times; M1 adds the server column. | M1 |
| D11 | **Maps and coordinates** | **Decided November 22, 2026.** (1) **Library:** MapLibre GL JS (BSD-3), the open-source fork of Mapbox GL JS. No Mapbox account or token. (2) **Map images (tiles):** start with the OpenFreeMap public instance (free, no API key, no stated limits). Plan a later move to self-hosted Protomaps PMTiles on Cloudflare R2, served through the Protomaps Worker with edge caching, if OpenFreeMap has reliability problems or new limits, or a custom style is needed. The style URL is one config value behind a single `MapView` component, so the move is a config change. (3) **When a map loads:** never by default. A location shows as text with an **Open in Maps** link built from Google Maps URLs (no API key). **Show map** loads MapLibre with a dynamic import and draws the pin; **Drop a pin** loads it the same way so the Planner can place or confirm a pin. No maps on invite cards, group cards, link previews, emails or texts. The print one-sheet shows the address and the Maps link, with no map image in MVP v1.0. (4) **Coordinates, in this order:** (a) from the provider's link or JSON when present; (b) a pin the Planner drops or confirms; (c) only then a geocoder called from an Edge Function, Geoapify's free tier. Store `lat`, `lng` and `coords_source` (`provider`, `planner_pin` or `geocoder`) on the option. No Mapbox geocoding: storing its results requires its paid permanent tier. (5) **Attribution:** MapLibre's attribution control stays on, so "© OpenStreetMap contributors" shows on every map, plus the credit Geoapify's free tier requires. (6) **Privacy:** coordinates count as the address. Wherever a home address is redacted (Viewers, previews, AI inputs), its coordinates are too, and no map shows. Place text goes to the geocoder only from the Edge Function, never with names or contact details. Tile requests show the tile host roughly which area is being viewed; OpenFreeMap sets no cookies and keeps no user database, and self-hosting removes that third party. Geoapify and the tile host are listed in the privacy policy (D14). | M5 |
| D12 | **Visual and stack wording in the PRD** | **Decided November 22, 2026.** The PRD now matches the code: WILDSTROM CSS with no Tailwind, and gold primary actions in the Storm theme (`#dfb84b`, used since Nov 19). December 2: Dot approved Meadow for Daylight, compact Fraunces 14/300 cards, static Horizon Edge and planning amber for scheduling method selection. **Replaced December 25, 2026** by the ifcancan look, one for everyone (PRD v0.70). Follow the [design system](design-system.md). | M2 (new UI) |
| D13 | **Gemini pilot scope and key storage** | Keep it in MVP v1.0 as the last milestone. Store the Planner's key encrypted server-side (Supabase Vault). Only an Edge Function reads it. | M9 |
| D14 | **Privacy policy and terms** | Needed before anyone outside the household opens a Venture link. M3 is built and tested without them; only the R1 pilot, when real Crews get links, waits for them to be published (Dot, December 4, 2026). The policy's effective date is the day it is published to production, which is a step in the [R1 gate](#m4--date-decision-and-lock-in) (Dot, December 11, 2026). With no ifcancan texts (D4), no SMS opt-in disclosure is needed. **Policy decided December 11, 2026** (PRD v0.35): issued by Calyco LLC, doing business as Orivoir, contact privacy@orivoir.com, no mailing address; no age rule for accounts; Ventures kept until deleted, cancelled Ventures deleted 90 days after their original end date once a cleanup job exists; self-serve **Delete account** in R1 ([CREW-14](user-stories.md#crew-14)); fonts self-hosted before R1 so no font provider is named; published at orivoir.com/privacy and /terms. The draft is [`docs/legal/privacy.md`](legal/privacy.md). The terms are drafted in [`docs/legal/terms.md`](legal/terms.md) (December 11): Nevada law, Clark County courts without arbitration, a US $100 liability cap, and a parent's permission for anyone too young to agree. Claude drafts them for Dot's review; they are not legal advice. The policy lists Geoapify and the map tile host (D11). Once paid links are on (D17), the policy must name every commission partner (PRD [Paid booking links](prd.md#paid-booking-links), rule 4). | The R1 pilot |
| D15 | **Pilot measurement** | The [R1 target](prd.md#pilot-targets) is at least 55% of available Crew spots filled. Instrumentation remains open. A first-party event table in Supabase, with no third-party analytics. Events carry IDs and timestamps only: no names, contact details or Planner address-book data. The booking click-out event ([BOARD-07](user-stories.md#board-07)) carries only the option ID, decision kind, member or account ID and timestamp. The **search opened** event ([BOARD-03](user-stories.md#board-03)) carries only the decision ID, decision kind, provider, member or account ID and timestamp. | R1 |
| D16 | **Order after R1** | M5 → M6 → M7 → M8 → M9, as above. Confirm or reorder. | M5 |
| D17 | **When to turn on paid links** (PRD [Paid booking links](prd.md#paid-booking-links)) | After the R2 pilot shows the revenue path working: searches opened from ifcancan-built links such as **Find a table**, ideas added with origin `search`, and how many of those are locked and marked **Booked** ([BOARD-03](user-stories.md#board-03)), read with the [BOARD-07](user-stories.md#board-07) click-out. Dot sets the threshold at the end of that funnel, for example the share of locked dinners that came from **Find a table** and were marked **Booked**. A pasted link never pays (D19), so the click-out alone can't show revenue. Until then paid links stay off, and [PAID-01](user-stories.md#paid-01) to [PAID-03](user-stories.md#paid-03) stay unscheduled. Programs such as Tripadvisor's pay nothing on the account holder's own click-outs, so Dot's own household bookings won't earn. | PAID-01–03 (after MVP v1.0) |
| D18 | **Route:** direct programs (Booking.com via CJ, Expedia Group including Vrbo, Viator) or an aggregator such as Stay22 | Start with one aggregator to cut integration and approval work. The trade-off is a smaller share and one more dependency: when Airbnb closed its affiliate program in March 2021, Stay22 lost 80% of its booking inventory. Airbnb has no program today, so Airbnb stays never pay. Commission is paid only after the stay or experience, and some programs exclude multi-room group bookings, so check each program's terms. Current published rates are under *Sources checked*. | After D17 |
| D19 | **Links people paste** | Never rewrite a link a Planner or Collaborator pasted. Paid links appear only where ifcancan builds the link itself, such as **Find a table** on a **Food → Eat out** decision or a **Find stays** button on a lodging decision ([PAID-03](user-stories.md#paid-03)). | After D17 |
| D20 | **Payee** | Programs pay a business. Decide it with the registered business and its EIN (the November 23 decision under D4 and D14), and apply to programs in that business's name. | After D17 |
| D21 | **Calendar reminders** ([guide](calendar-reminders.md)) | **Decided December 10, 2026** (PRD v0.33). Reminders come from each person’s own calendar app; ifcancan sends nothing, so D4 holds. The invitation offers **Subscribe** (first) or **Add to calendar** as soon as it opens. The Planner gets Planner-only calendar events and a nudge card with **Send a reminder** through the share menu. Card-safe fields only, Venture time zone, no location. Real-device tests of alarms, updates and share-menu suggestions before it’s promised ([CREW-11](user-stories.md#crew-11), [CREW-12](user-stories.md#crew-12)). | M4 |
| D22 | **Cancelling a Venture** (PRD [Cancelling a Venture](prd.md#cancelling-a-venture)) | **Decided December 11, 2026** (PRD v0.34). Only the Planner cancels, any time after launch, after **Cancel this Venture?**; it is final, with no reopen. A `cancelled_at` time on the Venture, not a new status, so `voting` and `planning` keep meaning the date phase. Child Ventures are cancelled with it. **Let your Crew know** opens with fixed messages. Links show **[Title] was cancelled.** without the plan, every guest function refuses, the card shows **Cancelled**, and the calendar feed keeps the events marked cancelled without alarms until the original end date ([CREW-13](user-stories.md#crew-13)). Deletion follows D14’s retention rule. | M4 |

### Decisions made

| Date | Decision | Outcome |
| --- | --- | --- |
| November 21, 2026 | D1 | Domain `orivoir.com`, registered at GoDaddy. Host: Cloudflare, chosen over Vercel, Amazon CloudFront, Netlify, Firebase Hosting, Azure Static Web Apps and Render because serving the app's files costs nothing at any traffic level, so a surge of visitors can't produce a hosting bill. DNS moves to Cloudflare's nameservers; GoDaddy stays the registrar. Workers Paid ($5 per month) before the first real invitation. |
| November 21, 2026 | D2 | Free Supabase projects for development and staging. Production moves to Pro before the first real invitation. |
| November 21, 2026 | D3 | Open. Claude compares current pricing and deliverability for two or three providers; Dot chooses. |
| November 21, 2026 | D9, D10 | The recommended defaults stand unless Dot objects: an import offer on first sign-in, which needs her confirmation, and a time zone that defaults to the Planner's device. |
| November 21, 2026 | Revenue path | Commission from booking sites through paid links, under the placement, disclosure, ranking, privacy and measurement rules in PRD [Paid booking links](prd.md#paid-booking-links). The consumer core stays free. Click-out measurement ships in M5. Turning paid links on waits for D17, with D18–D20 open. |
| November 22, 2026 | D11 | Replaced the earlier Mapbox plan (a Mapbox account and token, with Mapbox geocoding) with MapLibre GL JS and OpenFreeMap tiles, moving later to Protomaps on Cloudflare R2 if needed. Maps load only on **Show map**. Coordinates come from the provider or a Planner pin before the Geoapify geocoder, and coordinates follow address redaction. The goal is a map setup that costs close to nothing at any scale. |
| November 22, 2026 | D8 | Dot found Shape it and the Plan Board duplicated each other. Shape it retires and the Plan Board is the only planning view. Its answers become a Venture brief that the whole crew sees (Dot's choice over Planner-only notes), with must-dos as decision cards and starter decisions on an empty board. Separately, a hotfix removed the kids question and stopped collecting children's ages. |
| November 22, 2026 | D12 | Dot chose to update the PRD to the code as built: WILDSTROM CSS, no Tailwind, and the gold Storm accent instead of "lime primary actions" (PRD v0.21). |
| November 23, 2026 | D8 | Revised in PRD v0.22 (#44): a Venture opens to the Plan Board in either schedule mode, and Review dates opens Date Decision. The rest of the November 22 decision stands. |
| November 23, 2026 | Planning together | Early planning before the date is locked, alternative plans, duration-first scheduling, contextual accounts and consent-based Past Crew invitations were approved in PRD v0.22 and committed to MVP v1.0 in v0.23 (#44) as FLOW-01 to FLOW-03 and CREW-10, so MVP v1.0 is now 46 stories. The same change renamed the PRD label **Whole Trip** to **Whole Venture**. |
| November 23, 2026 | Departure screen | Dot clarified her November 22 decision: the kind message **This Venture has departed. All [limit] spots are filled.** is for people who missed the last spot of a full Venture, and **Nothing ventured, nothing gained…** is for people who let **Opt in by** pass without responding. After an early lock the screen says **This Venture has departed.** (PRD v0.24). |
| November 23, 2026 | Evenings past midnight | Dot chose to read an end time earlier than the start time on a single day or evening as ending the next day (PRD v0.25), instead of keeping #41's error and pointing to the multi-day workaround. Every place the times appear says "(next day)", so the saved times never carry the meaning silently. |
| November 23, 2026 | Planning-together data model | Dot chose, for FLOW-01–03 and CREW-10 (PRD v0.26): drafts are Ventures with an empty `launched_at` (not a third status, so `voting` and `planning` keep meaning the date phase); consenting to Past Crew invitations requires an account, so ORIVOIR reaches people only through their own sign-in email; a Past Crew invitation offers **Don't invite me from this person again**, alongside consent withdrawal; leaving the main Crew ends side-plan membership, for privacy; the "draft access" #44 placed in M2 means saving a Venture as a draft before launch. Claude's model: one or more plans per Venture with one chosen, relative days, plan support with reconfirmation, and Past Crew destinations resolved on the server. |
| November 23, 2026 | D3 | Dot chose Resend for sign-in codes (SMTP for Supabase Auth) and later invitations. Its free plan allows 100 emails a day and 3,000 a month. Its DNS records go in Cloudflare once `orivoir.com` moves there (D1). |
| November 26, 2026 | D5 | Dot chose day-level availability on a calendar over pre-cut windows (PRD v0.27). She ruled out tying stretches to weekdays: a stretch can start on any day in the range. She specified tapping single days, a range, or **Available every day** and then the days someone can't make, with the proposed dates shown as calendars and a red X on days that aren't proposed. She then accepted Claude's recommendations: one calendar for every length; showing only the weeks that hold proposed days; the red X reserved for days not proposed; the length as **One day or evening** or **N nights**, with the summary **4 for all 3 days · 1 for Saturday only** (Claude-drafted wording); and the calendar answer moving to M2. The 92-day span limit is Claude's suggestion. |
| November 23, 2026 | D4, D14 | ORIVOIR will sit under a registered business. Its EIN goes on the toll-free registration (D4), and its legal name goes in the privacy policy and terms (D14). |
| December 1, 2026 | Revenue path, BOARD-03 | Dot decided that ORIVOIR builds a **Find a table** link on **Where to eat** decisions and that it is monetized, so dining joins lodging and activities as a paid-link category under the same placement, label, neutrality and privacy rules (PRD v0.28). The earlier exclusion of dinner was never a recorded decision: the November 21 research had covered only lodging and activity programs. Decisions gain the `eat` kind so the app knows where to show the button. Paid links stay off until D17. Dot then accepted Claude's fix for the D17 evidence, which measured pasted links that can never pay: options record their `origin`, **Found something? Add it here** marks ideas found through **Find a table**, a **search opened** event joins the click-out, and D17 reads the funnel to **Booked**. Rejected: rewriting pasted links even with consent, asking people where they booked, and placing **Find a table** above manual entry. |
| December 2, 2026 | D12 / LAUNCH-01 | Dot approved the visual review of Meadow and shared compact cards, 14px Fraunces 300, Horizon Edge and planning amber for schedule selection, and requested deployment. CSS architecture consolidation is separate. |
| December 3, 2026 | D4, D3, D14, M3, CREW-08 | Claude flagged the legal risk of texts sent on a Planner’s behalf to people who never opted in. Dot decided that ORIVOIR sends no Crew invitations, neither texts nor emails (PRD v0.30). **Invite your Crew** is the one action after launch: it opens the phone’s share menu (Messages, WhatsApp, Mail, Copy) with the group link and the Venture card, and the Planner sends it to the people or group chat they choose. Dot removed separate **Email invites** and **Copy group link** buttons and left WhatsApp business messaging off. The locked card reads **Count you in? Respond by: [date]** (Dot’s wording). The card is drawn in the Planner’s theme and date format when they share; the invitation page follows the viewer’s. Dot made an RSVP deadline required and accepted Claude’s rules: **RSVP by** is set at **Lock this time**, seven days later by default and no later than three days before the start; missing it shows **This Venture has departed.**, opens the spot, and the Planner can **Let back in**. Applying the same deadline to fixed-date launches is Claude’s reading and needs Dot’s confirmation. M3 becomes Sharing and the Venture card, CREW-08 moves to M4, and personal links, contact selection, delivery retries, **Send date to N** and **Text me when [Planner] picks a date** are removed. Resend now sends only sign-in codes in R1 (D3). Still open: the name prompt’s label (Dot turned down *What should the Crew call you?*), the invitation page’s theme, the M7 Viewer email and the R1 pilot measure. |
| December 3, 2026 | LAUNCH-04, LAUNCH-06, DATE-03, M7, R1 measure | Follow-ups on the same PR. Dot made **Max crew opt-ins** required (over the planning headcount or both), so the R1 measure is spots filled out of it. Computer sharing must work with any app, so ORIVOIR’s computer menu leads with **Copy invite**, with **More apps** and **Email** after it (Claude’s design; Dot asked for app-agnostic sharing such as Discord, Slack, Facebook and TikTok). **Share the date** became one guarded flow: shown only after the lock is saved, built from saved data, **Not shared yet** until shared, and a versioned card image (Claude’s design; Dot asked for a simple flow with guards). Dot agreed the Viewer invitation becomes a share, **Invite to follow** (Claude’s wording). She labeled the name field **Enter your name or log in**, with **log in** as a link on the same line: it opens the log in or sign up screen and comes back to the invitation with the person’s name and photo filled in, and their response linked to their account. Members who logged in are listed first in the Planner’s Crew lists. Dot chose to make becoming a Collaborator need the Planner’s approval (over keeping it automatic): after a logged-in answer, **Send [Planner] a request to be a Collaborator?**, then **Approve** or **Not now** on **Who** (CREW-03, M5; Claude’s wording for the request card). Account linking, Collaborators, child Planners and Past Crew never used Planner contact data, so nothing they need was removed. Still open: the invitation page’s theme, **RSVP by** on fixed-date launches, and where **Past Crew** sits beside **Invite your Crew**. |
| December 3, 2026 | BOARD-01, FLOW-03, CHILD-01, CREW-03 | PRD v0.31. Dot proposed the guest flow for adding ideas: **+ Add an idea** for guests too, a screen saying only Collaborators can add ideas, then **Log in or sign up** or **Return to the Venture as a guest**. Claude filled in the rest and Dot said go: log in comes back to the same place with the Collaborator request ready and unsent, a logged-in member sees the request instead of log in, Viewers don’t see the button, and **Start a side plan** uses the same screen. FLOW-03 no longer drafts an idea before sign-in. Dot renamed the pending request **Collaborator request sent**. |
| December 4, 2026 | CREW-07 | PRD v0.32. Example cards rendered from `tokens.json` showed a long title, a long first name and three date ranges pushing text into the waves. Dot chose: the title shrinks and uses at most two lines, dropping to one line with “…” when there is more than one proposed date range or the locked dates cross a year (December 10, 2026), at most two proposed date ranges show, the first two the Planner proposed (December 10), with one **+N more** chip for the rest, and card dates use the short form. Dot also chose a faint glow on the Daylight title, matching the mockup. |
| December 3, 2026 | CREW-07, LAUNCH-06 | The Venture card’s picture. Dot rejected illustrations that cross the text and a thin strip that “loses itself”, then proposed waves with the title and dates casting the light instead of a sun. Dot chose it: five layered waves along the bottom in the theme’s landscape colors, the crests nearest the text catching the light, and no shape touching the text. She also set the locked dates only slightly larger than the proposed date chips. The card image is still; nothing animates it. |
| December 4, 2026 | D14, M3, R1 | Dot agreed with Claude’s recommendation that M3 not wait on the privacy policy and terms. Sharing, the share menu and the Venture card are built and tested as planned. Only the R1 pilot, when real Crews outside the household get links, waits for the published policy and terms. The share-link decision (D4) removed the SMS disclosures but not the policy itself, because invitees still give ORIVOIR their name, answers and, if they log in, their email. The registered business’s legal name is settled, so drafting can proceed. |
| December 5, 2026 | D3 | Resend set up for `orivoir-dev`: sending domain `mail.orivoir.com` verified (US East, tracking off), records in Cloudflare, sender **ORIVOIR <greetings@mail.orivoir.com>** through Resend's Supabase integration; a test reached the inbox. `orivoir-staging`'s hand-entered SMTP was refused on December 10 and is parked until M1 part 2 needs hosted staging email (handoff *Waiting on Dot*). |
| December 10, 2026 | D21, CREW-11, CREW-12, M4 | PRD v0.33. Dot proposed reminders that come only from each person’s own calendar app, “just like Google invites”, with no reminder email. Claude explained that a calendar invitation arrives by email to a typed address, which D4 rules out, so each person taps once. Walking the flow, Dot moved the calendar button to show as soon as the invitation opens, before answering, and said the real need is Planners: nudges and options to send a follow-up text. She chose one group reminder before the lock, accepted that a web page can’t fill in recipients or a named group chat (unconfirmed, no device test) over keeping phone numbers, and asked for the **Let your Crew know** card after a change. She then chose “Add with today’s changes”. Two new MVP stories in M4, so MVP v1.0 has 48. Claude-drafted wording: **Get a reminder before [Opt in by]**, **Check in with your Crew**, **Send a reminder**, **Let your Crew know**. |
| December 11, 2026 | D14, R1 | Dot decided the privacy policy's effective date is the day it is published to production. Publishing the policy and terms, with that date set, is now a step in the M4 **R1 gate**, which lists what must be true before the first link goes to anyone outside the household. |
| December 11, 2026 | D22, CREW-13, M4 | PRD v0.34. The **Let your Crew know** card decided under D21 had no cancel action to trigger it. Dot chose Claude’s recommendation: a Planner-only, final cancel that keeps the Venture read-only for the Planner, over a cancel with **Reopen**, deleting the Venture outright, or leaving cancel out of MVP. Claude’s reasons: the Crew still learns of it from the link and the calendar, and nothing has to roll back. Dot then said cascading to side plans needs handling, and chose to cancel them in the same save and hand off to their Planners: the panel names each side plan, and each side-plan Planner gets their own **Booked** list and **Let your Crew know** card. She chose this over letting side plans become their own Ventures, which would need new joining and access rules, and over blocking the cancel until every side plan is cancelled. She declined a **Bookings to cancel** checklist on the cancelled Venture, to keep MVP v1.0 under 50 stories. Claude drafted the wording. Dot approved **Cancel Venture**, **Cancel this Venture?**, **Keep it**, **[Title] was cancelled.** and **Cancelled**; **[Side plan] was cancelled because [Venture] was.** and the cancel messages are Claude’s, not yet reviewed. How each calendar app shows a cancelled event is unconfirmed until real-device tests. One new MVP story, so MVP v1.0 has 49. |
| December 11, 2026 | D14, CREW-14, M4 | PRD v0.35. Dot answered the privacy policy's open questions: no age rule for accounts; keep data until deleted, with cancelled Ventures deleted 90 days after their original end once a cleanup job exists (D22 defers to this); self-serve **Delete account** in R1 over Claude's recommended email-only requests, adding CREW-14 as the 50th MVP story; self-host the three fonts before R1 (Lane 2), so the policy names no font provider; publish at orivoir.com/privacy and /terms. The draft policy is `docs/legal/privacy.md`. |
| December 11, 2026 | D6, D7, DATE-03, DATE-04, M4 | PRD v0.36. D6: Dot first picked part-time RSVPs over Claude’s recommendation of one RSVP for the whole Venture, then moved **Count me in for some days** to the Icebox: responders can’t choose part. Opted-in members see the full Plan Board and itinerary, minus the Planner’s private contact data. D7: Dot chose Claude’s recommendation: change the date, keep memberships and availability, reset every RSVP to pending with a new **RSVP by**, over keeping RSVPs (a wrong headcount) or no changes in MVP (cancel is final, so everyone would be invited again). No new story: D7 joins DATE-03, so MVP v1.0 stays at 50. Claude drafted **Change the date** and the date-change message. |
| December 12, 2026 | LAUNCH-02, CREW-01, DATE-04, CREW-08 | PRD v0.37. From a side-by-side mockup, Dot chose that the invitation page follows the visitor’s device light or dark setting rather than the Planner’s theme; the card keeps the Planner’s theme. She kept **RSVP by** on fixed-date launches (Claude’s recommendation, over no deadline). She replaced the RSVP actions with **I’m in for [dates]** and **Sadly, I have to miss this one.**, with log in or sign up to save the Venture; Claude applied them after a lock too and wrote **Log in or sign up to save this Venture**, avoiding “follow”, which names the Viewer flow. |
| December 12, 2026 | LAUNCH-02, CREW-01, CREW-07, DATE-04 | PRD v0.38. Dot went back to **Count me in** and **Can’t make it** for the RSVP actions, before and after a lock, replacing v0.37’s **I’m in for [dates]** and **Sadly, I have to miss this one.** From a mockup she set the invitation page’s layout: the wordmark on top, the Venture card on the page with **[Planner] invited you to** and drifting waves, one text inset and a boxed name field; **Log in or sign up to save this Venture** is removed. No story moves. |
| December 12, 2026 | D8, [BOARD-01](user-stories.md#board-01), [BOARD-05](user-stories.md#board-05), [BOARD-09](user-stories.md#board-09) | PRD v0.39. Dot approved a Planner-first board ahead of M5. Group decisions are optional. All active Crew can vote. Collaborators can suggest. Food includes potlucks. One Venture-wide supply list supports shared claims and individual packing. |
| December 12, 2026 | D15, [CREW-05](user-stories.md#crew-05) | Dot confirmed the R1 target of at least 55% of Crew spots filled. A private share has no observable recipient count. Headcount, support votes and claims do not enter the measure. |
| December 12, 2026 | LAUNCH-05, CREW-01, CREW-03, D3 | PRD v0.40. Dot chose Google sign-in in R1, over Claude’s recommendation to add it right after R1. **Continue with Google** comes first on the log in or sign up screen, the email code stays, and both reach the same account for the same email. Built in M2 with the log in or sign up screen and `profiles`; no new story, so MVP stays at 50. Before the pilot: a Google OAuth client and brand verification (Dot), Supabase’s custom auth domain on production, and the privacy policy naming Google. Claude’s calls, for Dot to confirm: scopes limited to email, name and photo; Google’s photo kept only if the person keeps it; Apple, X and Facebook not planned (X may not share an email address, unconfirmed; Instagram can’t be a sign-in). Dot then put log in and sign up on the invitation page, account first (decision card, over Claude’s answer-first recommendation): **Continue with Google** and **Log in or sign up with email**, then **or just answer** and **Give [Planner] your name**, replacing **Enter your name or log in**. |
| December 13, 2026 | LAUNCH-04, LAUNCH-05, CREW-08, BUDGET-01, M2, M3 | PRD v0.41. After testing launch on `orivoir.com`, Dot chose a two-step wizard for R1 (**Set the Scene → Schedule**, sign-in, then the board) over keeping four steps with Crew and Budget collapsed, or waiting until after R1; Claude recommended it because the Crew is invited to a Venture that already exists and R1 gets smaller. **Max crew opt-ins** stays required, asked before the first share; fixed-date **RSVP by** moves to the share panel; the card preview moves from before sign-in to that panel. An exception to the December 11 pause on new product decisions. No story added. |
| December 18, 2026 | CREW-07, LAUNCH-04, Plan Board | PRD v0.47. Dot: the Venture card the Crew receives is the Plan Board's cover, with **Invite your Crew** at its top; the **Plan Board** label moves above the cover. |
| December 19, 2026 | M4, DATE-04, CREW-04 | A real-phone check showed a fixed-date invitation saying **This Venture has departed.** (the gap M3 part 1 left until M4). Dot chose (decision card) to start M4 with fixed-date RSVPs, **Count me in** and **Can’t make it** from the group link until **RSVP by**, over a holding screen until M4 or leaving it, while M3's remaining phone checks continue. The lock, lapsing, **Let back in** and **Change the date** stay in later M4 parts. No story moves. |
| December 19, 2026 | LAUNCH-06, DATE-03 | PRD v0.51. On Android Messages the message, the card and the preview's title repeated the same details, so Dot chose (decision card) a short shared message, the title and one question, with **Email** keeping the dates and the deadline because mail shows no card. |
| December 20, 2026 | LAUNCH-06, CREW-07, DATE-03 | PRD v0.52. Dot's own Android Messages screenshot showed the title three times (message, card, preview title line), so Dot set it to appear only on the card: the message is “Which dates work for you?” (or “Count you in?”), and with the picture the preview carries no title, so chats show only orivoir.com under the card. WhatsApp, whose docs require a title and description for any preview, still gets them (Dot chose this on a decision card, over no title anywhere). |
| December 20, 2026 | LAUNCH-02, LAUNCH-03, CREW-06, CREW-09 | PRD v0.53. Dot asked whether the calendars should be one component, for UX research and for a mockup of the best calendar for ORIVOIR. After three rounds of comments on Claude's mockup (a tint, not a dashed outline, for proposed days; one connected band; the counts in the same round days), she approved it. One `MonthCalendar` grid now draws all four calendars: stacked scrolling months, one band per range with solid ends, a today dot, arrow keys, and three stepped count fills. This replaces the red X she specified for D5 on November 26: days not proposed are quieter instead. Claude left out "maybe" answers and drag-to-select. |
| December 20, 2026 | LAUNCH-06, CREW-07, DATE-03 | PRD v0.54. From Dot's screenshot of another app's photo-and-title preview, Dot chose (decision card, after a mockup) a preview whose picture shows only the title, large, with “Dot invited you to Blood on the Clocktower. Pick your dates by Sun, Dec 20.” in the chat's line under it (Dot first asked for “Dot asks you to join … before …”, then chose Claude's “invited you to … by …”, which matches the invitation page, and “[Title] on [dates]. RSVP by [RSVP by].” for fixed or locked dates; the picture keeps its navy ground and the page's theme color is the waves' darkest aqua, for the bar a chat draws under it) and only the link sent, over keeping v0.52's preview. The Plan Board cover keeps the full card. |
| December 20, 2026 | LAUNCH-02, LAUNCH-03 | PRD v0.55. Dot reported that the shared calendar's scrolling went on and on and was hard to get past once a date was chosen. Claude removed the calendar's own scroll box: months sit in the page, two at first from the chosen dates' month, with **Show more months** and **Show earlier months**. A selection years ahead no longer draws every month in between, which had also slowed a test past CI's limit. |
| December 21, 2026 | Review dates | PRD v0.56. Dot chose (decision card) to remove the legacy **Optional travel planning tools** (outer window, estimates and their AI prompt, fare windows; about 2,250 lines with their tests), which no story covered. Saved fields stay readable; their now-unused CSS goes with audit item 6 (CSS layering). |
| December 23, 2026 | M4, DATE-03, LAUNCH-03, LAUNCH-06, D7 | PRD v0.57. After changing a date on her phone, Dot found it unintuitive and had to hunt for resharing. Dot chose (decision card) to build **Change the date** with **Let your Crew know** next, for fixed and proposed dates, ahead of ranked stretches: an exception to the pause on new product decisions, because the share step after new proposed dates is new. Dot then chose (in the design thread) that these shares carry a short message with the link, an exception to v0.54's link alone; the first invitation stays link only. Claude's readings: D7 covers fixed dates, a new time counts as a new date, and the database refuses a new date once the Venture has started. |
| December 23, 2026 | CREW-07, LAUNCH-06, DATE-03 | PRD v0.58. Dot's Android Messages screenshot showed the preview line cut off before its date, so she asked for a shorter line and chose (decision card, after a mockup) the date and RSVP by alone: “Sat, Dec 26. RSVP by Wed, Dec 23.”, or “Pick your dates by Sat, Dec 26.” for proposed dates, each date and the RSVP by kept whole. The chat shows the sender and the picture the title. The same screenshot settled two M3 phone checks: Messages draws a fresh preview for the same link after a date change, and takes the bar under the picture from the picture (navy in Storm). |
| December 23, 2026 | DATE-01, M4 part 2 | PRD v0.59. Dot gave the go for M4 part 2 ("move on") and, after seeing it, set **Review dates**' card: **Who can make it?** as a title that opens into the card with a slide and fade (her example's style), the counts per day at the top with the best stretches below, and **See who** closed until opened. Three stretches shown, **Best days**, **N for both days** and **Ringed: [dates]** are Claude's calls. |
| December 23, 2026 | CREW-01, DATE-04 | PRD v0.60. On her phone, Dot saw no sign that her answer had saved or reached the Planner. The invitation page now shows **Saved. [Planner] can see your answer.** under the buttons (a usability fix, no migration). Dot chose (card) to invite guests to make an account after answering with M5, when an account keeps the answer (CREW-03 linking) and opens the Plan Board, over pulling linking forward now or also showing the Crew each other’s answers. |
| December 23, 2026 | DATE-03, DATE-04, CREW-08, M4 part 3 | PRD v0.61. Dot gave the go for M4 part 3. The flow is the one decided on December 3 and 11. Claude's calls while building, for Dot to revise: optional times in the lock panel (a later time change would reset RSVPs), a start time required when the Venture starts today, no unlock in an account, the original link for **Share the date**, the departure message that names the lock, and **Who** without **Max crew opt-ins** after a lock. Dot then chose (decision card) that a date locked before anyone answers opens like a fixed date, over keeping joining closed, because that Venture could never have a Crew. After seeing the Plan Board on a phone, Dot chose to show the locked date on the Venture card itself (a lock beside the dates and set-date wording) over a message above the card. A fixed-date launch keeps **Count you in?**, since it still invites people. |
| December 23, 2026 | DATE-01, DATE-03, LAUNCH-06 | PRD v0.63. Dot: the counts per day are the only calendar on **Review dates**, the Planner locks from them, and the button names the chosen date. Dot also asked for sharing to be easier to find. Claude's calls, for Dot to revise: the best date chosen to start with, **Who can make it?** starting open, the leading date on the Plan Board, a stretch chosen from its first day, the confirming panel kept because a lock can't be undone, a date nobody proposed going through **Change proposed dates**, and **Share** in the header, outlined so it doesn't compete with the page's main button. The airfare field that sat beside the removed calendar is gone for proposed dates in an account. |
| December 24, 2026 | CREW-08, DATE-04 | PRD v0.64. Dot reported **Share** doing nothing on a Venture that starts today. A date with no start time counted as starting at midnight, so its RSVPs were already closed. Claude's reading, for Dot to revise: such a date takes RSVPs until the end of its first day, a start time still closes them when it comes, and the share panel says why **Share** is off. **Change the date** still stops as the day begins. |
| December 24, 2026 | CREW-08, DATE-04, M4 part 4 | PRD v0.65. Dot gave the go for M4 part 4. The flow is the one decided on December 3 and 11. Claude’s calls, for Dot to revise: someone let back in can answer until the Venture starts; **Let back in** is refused at **Max crew opt-ins**; the lapse is worked out when read, so no scheduled job is needed. |
| December 24, 2026 | Plan Board, CREW-05 | PRD v0.66. Dot found **Who** beside **Invite your Crew** confusing: **Edit Venture**, with a pencil, takes its place, and the headcount under the card opens **Who**. Claude's addition, for Dot to revise: the spots filled open **Who** until a headcount is set. |
| December 24, 2026 | CREW-02, CREW-04, CREW-05 | PRD v0.67. Shown a full Venture’s page on her phone, Dot asked for ideas, then said to start the fixes Claude recommended: **Ask for a spot** with **Make room**, **Log in** for people who already answered, **Open Plan Board** on the Planner’s own link, and **This Venture is full.** **Ask for a spot** is an exception to the pause on new product decisions before R1; Claude recommended it because it fills spots, which is what R1 measures. **Message [Planner]** and **Start your own Venture** were left out. Claude’s calls, for Dot to revise: a held spot is that person’s until they answer or the Planner takes it back, so the raised limit can’t go to someone else with the link. Dot then changed the first build: asking takes an account, the person sees that the Planner has been notified, and they can opt in to hear back. Dot chose email, Claude’s recommendation, over phone notifications (an iPhone allows those only once ORIVOIR is on the Home Screen) and over news shown only inside ORIVOIR. The database sends it through `pg_net` with a Resend key kept in Supabase Vault, so no server or service key is added. |
| December 24, 2026 | CREW-04, CREW-05, CREW-08 | PRD v0.68. Dot said yes to the same request for people who missed **RSVP by**, then asked for the notifications in the app too. Claude recommended notices on **Home** with a number in the menu over a notification inbox, which would be larger new scope before R1; Dot agreed. Claude’s calls, for Dot to revise: **Let back in** on a request raises a full limit by one, since the Planner is answering a named person, while **Let back in** without a request still needs a free spot. |
| December 25, 2026 | LAUNCH-01, LAUNCH-05, D1 | PRD v0.74, redesign step 3 with the new name. The masthead spells ifcancan, so the name arrives with the new **Home**. Dot bought `ifcancan.app` at Cloudflare the same day and first chose (decision card) to switch the address at the same time. **Changed December 26, 2026:** Dot agreed to split them. The new **Home** goes live on `orivoir.com`; the address, the emails’ sender and sign-in settings move just before the R1 pilot, after the remaining screens and M4. |
| December 25, 2026 | CREW-01, CREW-07, LAUNCH-04 | PRD v0.71, redesign step 2. The Venture card becomes a 35 mm slide with the lit waves in its window, as Dot approved in the redesign mockup. Dot chose (decision card) to put the answer before **Log in or sign up**, as the same mockup shows, replacing the account-first order of December 12. |
| December 25, 2026 | D12, M4, R1 | PRD v0.70. Dot gave the ifcancan concept and chose (decision cards) **redesign first, then finish M4, then R1**, and **one look for everyone** over keeping a light theme. Dot then approved the look of their own page over the mockup PDF: a vintage surf magazine that is still plainly an app, with Bebas Neue titles, Barlow Semi Condensed text, DM Mono labels and, after first ruling it out, one cut of Fraunces for headline moments. **VOL.** in the new masthead shows the app version. The welcome picture is one frame with surf on the left half, two friends mid-laugh top right and Monument Valley bottom right, printed like an old magazine; it arrives with the new Home. Step 1 is one PR with no migration: `ventures.card_theme` stays, always saved as `storm`, as the mark that a Venture was shared. |
| December 19, 2026 | LAUNCH-04, CREW-07 | From the real-phone checks, Dot found the 64-character group link was "a lot" in a text. New Ventures get a 16-character link code of letters and digits (about 95 random bits, Claude's choice of length); links already shared keep working. |
| December 19, 2026 | D1, CREW-07 | Dot chose (decision card) to draw the link-preview card picture on Cloudflare, in the orivoir.com Worker, over drawing it on the Planner's phone at **Share** or sending words-only previews. Chat apps fetch the preview the moment the link is pasted, so the picture is drawn on request from the preview-safe fields and cached under a version made from them; the phone route risked Safari closing the share menu while an upload finished and would have let anyone upload any picture as their card. It is one module in the existing Worker, not a separate service. It needs Workers Paid ($5 a month), which D1 already scheduled before the first real invitation. |
| December 19, 2026 | Plan Board, BOARD-08 | PRD v0.50. Dot set the cover's order (adults and children right under the card, then the note, then budget and details) and renamed **Add a brief** to **Add a note**. |
| December 18, 2026 | Plan Board, CREW-07 | PRD v0.49. Dot chose (decision card) to keep every setup action inside the cover with the card, and asked for a smaller wordmark on the card. |
| December 18, 2026 | Plan Board | PRD v0.48. Dot: duplication is bad UX, so the cover drops the duration and dates the card already shows, including the **Decide which dates** pill; **Review dates** stays. |
| December 17, 2026 | CREW-05 | PRD v0.45. Dot chose (decision card) to show **N of M spots filled** on the board cover and Venture cards, and the planning headcount only once she sets it, after every card read **4 people** copied from her Family profile. Claude recommended it. Built in M2 part 5 (`crew_counts()`, `Trip.headcountSet`). |
| December 17, 2026 | CREW-06 | PRD v0.44. Dot chose (decision card) how the Crew's calendar taps work: a tap starts a range and the next ends it, a single day is two taps on it, a tap on a selected day clears only that day, and taps outside a selection add more ranges and days. Claude had recommended one day per tap with an offer to fill the gap. |
| December 17, 2026 | LAUNCH-06, CREW-01 | Dot agreed to pull a plain **Copy invite** forward from M3 into M2 part 4, so the invitation page can be tried before M3: after **Max crew opt-ins** is set, **Invite your Crew** shows **Copy invite**, which copies a short message and the group link. The share menu, **More apps**, **Email** and the card image stay in M3. |
| December 17, 2026 | CREW-04, LAUNCH-04, data model | Dot chose (decision card) to keep the group link’s token readable by the Planner, as an exception to storing tokens only as digests. The group link is forwardable and only lets a visitor answer; a digest would mean a new link on every share, breaking links already in group chats. Private response tokens stay digests. Claude recommended it. |
| December 17, 2026 | LAUNCH-03, Plan Board | PRD v0.43. Dot: a multi-night Venture with open dates uses the same dashed pill as a one-day Venture, reading **Decide which dates · [dates]** and opening **Review dates**. Built in `PlanBoard.tsx`, the Plan Board lane’s file. An exception to the pause. |
| December 17, 2026 | LAUNCH-03, Plan Board | PRD v0.42. After testing on `orivoir.com`, Dot chose (decision card) to drop the day structure from one-day boards: a Venture of one day or evening, by its length or a single fixed or locked day, plans on one list without a day heading, **Add a day** or **Whole Venture**. The same day she set the open cover: proposed dates without the launch year, **Remaining time to opt in: [time left]**, and a dashed **Decide which day and time · [dates]** pill for one day or evening. Claude recommended it over waiting until after R1. Built by the Build lane in `PlanBoard.tsx`, the Plan Board lane’s file, as a small change. An exception to the pause. |
| December 14, 2026 | [LAUNCH-02](user-stories.md#launch-02), D12 | Dot approved a 390px maximum width for **Set a date** in both Storm and Daylight. Opening and removing times keeps the calendar steady. The time presets fit two per row at full width. See the [design system](design-system.md#what-the-parity-gate-verifies). |

## 5. Architecture

### 5.1 Routes and hosting

| Surface | Route | Notes |
| --- | --- | --- |
| Home, wizard, Venture workspace | `/`, `/new`, `/ventures/:id/...` | Path routes from D1. Old hash links redirect. Explore and Itinerary paths also open the board. |
| Date Decision | `/ventures/:id/dates` | Planner |
| Plan Board | `/ventures/:id/plan` | Planner and Collaborators by account; Attendees by private access; Viewers redacted |
| Edit Venture and Print one-sheet | `/ventures/:id/setup` and `/ventures/:id/print` | Inline details on the same board and the Planner’s print view |
| Budget view | `/ventures/:id/budget` | Planner edits; Crew reads the rollup (M6) |
| Group invite | `/invite/:token` | Public card metadata and card image, then the join page; no side effects on open or preview |
| Follow link | `/follow/:token` | Public card metadata, then **Request to follow** (M7); never joins the Crew |
| Manage my response | `/me/:token` | Private member link |
| Following | `/my-ventures/following` | Signed-in Viewers |

A Cloudflare Worker (D1) serves `/invite/:token`, and from M7 `/follow/:token`, with only the preview-approved card fields (title, the proposed or locked dates, the deadline and the Planner’s first name) and draws the card image in the theme and date format the Planner had when they last shared. Only these routes and their card images run the Worker; every other request is served as a static file. The Worker never includes a Crew name, response, address, the Venture brief or a private token in the metadata or image URLs ([Crew invitations](crew-invitations.md)). Previews in Messages, WhatsApp and Mail, and a message with no preview, are tested on real phones.

### 5.2 Supabase

- **Projects:** `orivoir-dev` and `orivoir-staging` (free), and `orivoir-prod` (Pro, per D2).
- **Code in the repo:**
  - schema and policies as migrations in `supabase/migrations/`
  - Edge Functions in `supabase/functions/`
  - seed data for tests
- **Secrets:** stay in Supabase Edge Function secrets and the hosting provider's environment. Never in the repo, the client bundle or this chat. The Vite client gets only the project URL and the publishable key (`sb_publishable_…`), never the legacy anon key, which Supabase deprecates in early 2027.
- **Auth:** **Continue with Google** (Supabase’s Google provider, scopes `openid email profile` only) or an email one-time code through the D3 provider, for Planners, invitees who log in, Collaborators and Viewers. Supabase links identities with the same email address to one user ([docs](https://supabase.com/docs/guides/auth/auth-identity-linking)). Before the pilot, production uses Supabase’s custom domain for auth so Google’s screen shows an `orivoir.com` address instead of the project’s `supabase.co` address ([docs](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [custom domains](https://supabase.com/docs/guides/platform/custom-domains)); it’s a paid add-on and its price is unconfirmed. The Viewer's private **Request to follow** link is a separate, single-use, expiring token issued by an Edge Function, not a reusable sign-in link.

### 5.3 Data model

These responsibilities come from [PRD *Routing and data*](prd.md#routing-and-data) and [Crew invitations](crew-invitations.md#server-and-data-contract). Names are proposals.

| Table | Key fields | Rules |
| --- | --- | --- |
| `ventures` | Planner, title, destination, region, `time_zone`, `schedule_mode` (fixed or decision), `status` (voting or planning), fixed or locked schedule, `opt_in_by`, target window (the outer span of the proposed dates), length (free-text `ideal_length` from M1; M2 adds `length_nights`), `max_opt_ins`, planning headcount, budget amount, currency and basis, cushion, `parent_venture_id`, `legacy_local_id`, brief (`brief_feel`, `brief_avoid`, `brief_notes`, `brief_shared`), `planning_data` (transitional), `launched_at` (empty while a draft), `featured_decision_id` (**Ask the Crew**), `client_request_id` (side plans), `rsvp_by` (fixed or locked dates), `card_theme` and `card_date_format` (saved when the Planner shares), `cancelled_at` (empty unless cancelled; D22) | One nesting level. `legacy_local_id` makes the browser import idempotent. `planning_data` is a Planner-only JSON object holding the existing planning tabs' data until M5 moves it into plans, decisions and options. Columns arrive with the milestone that uses them: M1 creates the table, M3 adds `rsvp_by`, `card_theme` and `card_date_format`, M5 adds `featured_decision_id`, M8 adds `parent_venture_id` and `client_request_id`. A draft (no `launched_at`) is visible only to its Planner; launch sets it. `status` keeps meaning the date phase. `client_request_id` is unique per creating membership, so a side plan started through sign-in is created once. |
| `candidate_windows` | Venture, stable slot key, start and end dates, revision | The Planner's proposed dates (D5): one row per unbroken run of proposed days, so striking a day splits a run. The proposal spans at most 92 days. Revising bumps the revision and asks for fresh answers (DATE-02). M2 drops the time columns M1 created, because times belong to the Venture's schedule. |
| `invitations` | Venture, issuer, source gathering, recipient account, state (pending, claimed, revoked), membership | Past Crew only (M8). One per (Venture, recipient account). Planner-only. The destination comes from the recipient’s own account at send and is never shown to the inviting Planner. Crew invitations are shared by the Planner and leave no row (D4). |
| `profiles` | Account, display name, optional photo reference | Set at sign up, from M2. With Google, its name and photo are suggestions; the photo is copied into ifcancan’s storage only if the person keeps it, so pages never load it from Google. Fills in the name and photo when someone logs in or signs up from an invitation; the person can change them. The photo is the person’s own choice and is shown only to the Crews they join. |
| `memberships` | Venture, account (required for Collaborators), role, shared display name and photo choice, status (active, removed, lapsed), `opted_in_at`, Collaborator request time and outcome (pending, approved, not now) | One active membership per person who joined through the group link or claimed a Past Crew invitation. Removal revokes access. Lapsed means **RSVP by** passed without an RSVP; **Let back in** makes it active again with its earlier answers. Leaving or removal from a main Crew also ends that person's memberships in its child Ventures. |
| `spot_requests` | Venture, account, status (pending, approved, declined, joined), whether **Make room** raised the limit, whether the Planner and the person were emailed, and the person’s choice to be | `membership_id` is set when someone who missed **RSVP by** asks to come back (PRD v0.68). An approved request holds one spot until that person joins. No contact details: `send_email` reads the address from Supabase Auth. No direct access: functions check the account or the Planner. Deleted with the Venture or the account. |
| `private_access` | Token digest, purpose (Past Crew invitation, member, viewer-follow), scope, expiry, revoked or used time | Tokens are high-entropy and only digests are stored. Viewer-follow tokens are single-use. The group link’s token is the one exception: it lives on `ventures.group_token`, readable only by the Planner, because the link is forwardable and only lets someone answer (Dot, December 17, 2026). |
| `availability` | Membership (one current), submitted time, `none_work`, and one `availability_days` row per proposed date the person can make | A missing row means pending. An empty submission means **None of these work**. Dates are plain dates in the Venture time zone (D10). Each day must be a proposed day. |
| `attendance` | Membership (one current), schedule version, going or not going, for the whole Venture | Separate from availability. A new schedule version (D7) leaves every member pending. |
| `send_operations`, `deliveries` | Operation key, purpose; per delivery: status (queued, accepted, delivered, failed, uncertain), attempts, provider message ID | Email only, for **Request to follow** sign-in emails (M7) and Past Crew invitations (M8). Unique operation key and provider message ID make sends and callbacks replay-safe |
| `messaging_permissions` | Destination, sender, purpose, source and time, withdrawal or suppression | Email only; ifcancan sends no texts (D4). Checked again at dispatch |
| `follower_access` | Venture, account, status (pending, approved, declined, revoked) | Unique per (Venture, account) |
| `past_crew_consents` | Venture (the shared gathering), account, granted time, withdrawn time | Account required. Unique per (Venture, account). Checked when Past Crew is listed and again at send. A child Venture has its own consents. |
| `crew_blocks` | Blocking account, blocked account, created time | From **Don't invite me from this person again** on a Past Crew invitation. Blocked pairs are left out of Past Crew lists and sends. |
| `plans` | Venture, title, outline note, length, optional proposed window, proposer membership, revision, chosen | Every Venture starts with one plan. At most one chosen per Venture (a partial unique index). Changing a plan's proposed dates or length bumps its revision. |
| `plan_supports` | Plan, membership, supported revision | One per (plan, member). Support for an older revision shows as needing reconfirmation. Separate from availability and attendance. |
| `decisions`, `options`, `supports` | Plan, relative day (Day N) or Whole Venture, title, direct or question, category, optional Food style, window, limit; option title, place, address, coordinates (`lat`, `lng`, `coords_source`: `provider`, `planner_pin` or `geocoder`; D11), source, proposed time, estimate (amount, currency, basis, quantity), cost state, confirmed amount and quantity, included, booked, `origin` (`search`, `pasted`, `manual` or `ai`, set by the app), private draft, `client_request_id`; support per member | One support row per (option, member). One locked option per decision. Only the chosen plan's decisions feed the itinerary and budget. `client_request_id` is unique per member, so an idea posted through sign-in is created once. |
| `gear_items`, `gear_claims` (M5 proposal) | Venture, label, shared or personal, quantity, revision. Claims reference an item and member with a positive quantity. | One claim per member and item. No claims for personal items. Serialize changes against remaining units and membership. Keep packed checks on the device. |
| `child_links` | Child Venture, main Venture, status (requested, approved), linked cost | Updates flow from the child |
| `ai_connections`, `ai_requests` | Planner, encrypted key reference, per-Venture Collaborator access, limit, usage | Requests log counts and outcomes, never prompt text containing personal data |
| `events` | Event name, Venture ID, member or account ID, timestamp | For D15 only. No names or contact details. The booking click-out event (BOARD-07) records only the option ID, decision kind, member or account ID and timestamp. The **search opened** event (BOARD-03) records only the decision ID, decision kind, provider, member or account ID and timestamp. |

**Budget rule on the server.** The client's `withBudgetTotal` won't run on server-side writes. The PRD says a group estimate is "derived when needed … without overwriting the saved entry", so the database stores the entry (amount, currency, basis) and computes the group target when it's read, in a view or function. It doesn't store the derived total. The same applies to estimates that use the default quantity (M6).

**Planning together on the server** ([FLOW-01](user-stories.md#flow-01)–[FLOW-03](user-stories.md#flow-03), [CREW-10](user-stories.md#crew-10)).

- **Plans and days.** At date lock, Day N lands on the start date plus N − 1 in the Venture time zone. Days past the end are flagged for review and keep their ideas. Choosing a plan and locking dates work in either order and leave availability, memberships and RSVPs alone.
- **Four commitments.** Interest is joining (`opted_in_at`), support is `supports` and `plan_supports`, availability and the RSVP (`attendance`) have their own tables. Nothing new stores them.
- **Drafts.** A Planner's draft lives on the server with an empty `launched_at`. A guest's own draft, and a guest's unposted idea or side plan, stay in their browser until they sign in.
- **Past Crew.** A gathering is complete once its locked end time has passed; there is no completed status. Eligible people are the consenting accounts among that Venture's members, minus the inviter, withdrawn consents and blocked pairs. Answers and memberships are never copied into the new Venture.

### 5.4 Access model

- **Planners and Collaborators** use Supabase Auth and row-level security on every table. A Planner owns their Ventures. A Collaborator acts through an active membership tied to their account.
- **Attendees** never get direct table access. Every guest action goes through a small set of database functions that take a private token or group token:
  - open the card (read only)
  - submit availability
  - RSVP
  - support an option
  - read the Venture supply list and claim or release their own shared units using private member access

  Each function checks the token's scope, the Venture's phase, the cutoff and capacity, and writes in one transaction, locking the Venture row so two people can't take the last spot.
- **Viewers** read through a redacted projection. Home addresses and their coordinates, minors' details, the Venture brief, invitations, contact data and tokens never leave the database for them.
- **Venture brief:** the Planner writes it. Collaborators read it through membership and Attendees through the card function. While `brief_shared` is false (an imported draft), only the Planner reads it.
- **Drafts:** a Venture with no `launched_at` is readable and writable only by its Planner.
- **Cancelled Ventures** (D22): once `cancelled_at` is set, only the Planner reads the Venture, and no one writes to it. Every guest function, the card function and the Viewer projection return only the title, the dates it had, the Planner’s first name and that it was cancelled. Setting `cancelled_at` on a main Venture sets it on its child Ventures in the same transaction.
- **Support names:** the names behind support counts, for options and for plans, are visible to the Crew and never part of the Viewer projection.
- **Past Crew:** listing and sending go through server functions that recheck consent, withdrawal and blocks each time, return names only, never destinations, and resolve each destination from the recipient's account at send. Membership in a main Crew gives no access to a child Venture's roster.
- **Edge Functions:**
  - the email worker and provider callbacks (signature-verified), for **Request to follow** sign-in emails and Past Crew invitations
  - the Venture card’s preview metadata and image, on the host (the D1 Worker)
  - the Viewer follow action
  - geocoding fallback (Geoapify), only when the provider gave no coordinates and the Planner set no pin
  - the Gemini proxy
- **Realtime** pushes Crew changes to the Planner. Guests reload state when they open a link, and a stale submission shows the current phase.

**Gear access ([BOARD-09](user-stories.md#board-09)).** Only the Planner manages requests. Resolve the actor from a verified account membership or private member credential. The public group token grants no access. Check membership, revision and remaining quantity together, returning current state on conflict. Release claims when membership ends. Exclude all gear and claims from Viewer data, messages and calendar feeds. Never expose `planning_data` to the Crew.

### 5.5 Moving off browser storage

Browser-only builds save locally. In account-enabled builds, M1 keeps existing local Ventures until the Planner imports them (D9) and requires sign-in at launch. The import maps each local Venture to `ventures` plus its existing budget fields and keeps the original ID in `legacy_local_id`, so running it twice changes nothing. Imported Ventures arrive launched (`launched_at` set to the import time). From M5, each has one chosen plan holding its decisions. Shape it answers become a draft brief with `brief_shared` false: the purpose answer becomes the feel line, the avoid answer the avoid line, and the notes plus the pace, bases, lodging, transport, must-do, food and season answers become labeled lines in the notes. A kids answer is never imported. The browser copy is kept until the import is confirmed. Keep decisions, selected options, headcount and gear in the Planner’s private `planning_data` during this transition. Reset `briefShared` there as well as `brief_shared` on the row. Device-only packed checks stay outside the import.

## 6. Milestones

### M1 · Foundation

**Goal:** a signed-in Planner can launch and reopen Ventures from the cloud on any device, on the new domain.

- **Build:**
  - the domain and host move; path routing with redirects from old hash links
  - Supabase projects and migrations for `ventures` (including `launched_at`) and `candidate_windows` (ready for M2)
  - email-code sign-in at launch, with the draft kept through sign-in (no recipients yet)
  - Ventures saved and loaded through Supabase
  - the Venture time zone on the server (the browser side shipped in #43)
  - the browser-import offer
  - Gist sync made export-only
  - CI runs database tests against a local Supabase
- **Moves to the server:**
  - the budget entry and the derived group target (5.3), with BUDGET-01's tests run against the server
  - a Planner can reopen the Plan Board, budget, dates and supply list from the account
- **Verify:**
  - every existing unit test and browser flow still passes (107 and 7 at the baseline)
  - new browser flows for sign-in with draft restore, launch and reopen on another browser session, and import idempotency
  - row-level security tests showing one Planner can't read another's Venture
- **Needs first:** D1, D2, D3, D9, D10. Start the D14 drafts now; they take calendar time.
- **Risks:**
  - The routing change touches every link. Mitigate with redirects and a link test across all current routes.
  - Email deliverability. Mitigate with a verified sending domain before anyone outside the household signs in.

### M2 · Crew and joining

**Goal:** people answer from the Venture’s group link without accounts. Capacity holds under concurrency.

- **Build:**
  - **Two-step wizard (PRD v0.41):** **Set the Scene → Schedule**, with **Launch Venture** ending Schedule; the Crew and **Budget & Launch** steps and **Skip for now** go. Launch opens the Plan Board with the group link at the top and **Add adults and children** collapsed under it (the existing headcount form, optional). **Max crew opt-ins** is required before the link is first copied or shared, not at launch ([LAUNCH-04](user-stories.md#launch-04)); `max_opt_ins` stays empty until then, and the database refuses a first response while it is empty.
  - **Proposed dates (D5):** in Schedule, the optional length (**One day or evening** or **N nights**), then one or more ranges with single days struck out, spanning at most 92 days; shown on the board, and in the M3 share panel's card preview ([LAUNCH-03](user-stories.md#launch-03)). A migration adds `length_nights` (empty when not set, 0 for one day or evening) and drops the time columns from `candidate_windows`. A Venture saved before M2 keeps its free-text length as a Planner-only note.
  - **At launch:** the group link at the top of the board, with a plain copy action that first asks for **Max crew opt-ins**, until M3 builds **Invite your Crew**.
  - **Group landing page:** the Venture’s slide, the question, the name field, **Give [Planner] your name**, with the answer, then **Log in or sign up** (PRD v0.71). The name is required and suggests an initial when the name is in use; the log in or sign up screen offers Google and email (sign up asks for a name and an optional photo, suggested by Google when used) and returns to the same invitation with the name and photo filled in; the response links to the account, and an entry the account already has in this Venture reopens ([CREW-01](user-stories.md#crew-01)). Sign up adds a name and an optional photo to the account (`profiles`; photos in Supabase Storage). The Collaborator request and the Planner’s approval arrive with M5, **Responding as [name]**, the availability calendar and **None of these work** ([CREW-06](user-stories.md#crew-06)), fixed-date RSVP, and **Manage my response**.
  - **Joining:** one atomic join function for the group link. **This Venture is full.** “All [limit] spots are filled.” when full; M4 adds the cutoff and early-lock messages (the **Request to follow** button arrives in M7; until then the screen says to ask the Planner).
  - **Who view:** joined members, **N of M spots filled**, each name beside its latest answer, members who logged in first with their photo ([CREW-09](user-stories.md#crew-09)), **Remove from Crew**, raise the limit.
  - **Availability calendar:** one `AvailabilityCalendar` component that shares `CalendarPicker`'s month grid. Single days, a range, and **Available every day** with taps that clear days. Only the weeks holding proposed days; days not proposed are quieter, named "Not proposed", with a legend. Since PRD v0.53 every calendar draws its days through one shared grid, `MonthCalendar`, with `src/domain/calendarDays.ts` for the date helpers and `month-calendar.css` for its rules; the red X is retired. A tap starts a range and the next tap ends it, so a single day is two taps; a tap on a selected day clears only that day (Dot, December 17, 2026, PRD v0.44).
  - **Date Decision.** **Review dates** opens status, roster and counts per day on the calendar ([LAUNCH-03](user-stories.md#launch-03)). A Venture in **voting** opens the Plan Board first.
  - **Drafts:** the Planner can leave the wizard and come back to a saved draft (no `launched_at`) that only they can see; launch sets `launched_at` ([FLOW-01](user-stories.md#flow-01)). Adding ideas to a draft comes with the board in M5.
  - **Duration first:** Schedule, the invite preview and the cards show the length above the dates ([FLOW-02](user-stories.md#flow-02)).
- **Closes:** LAUNCH-03, LAUNCH-04, CREW-01, CREW-02, CREW-04, CREW-05, CREW-06, CREW-09.
- **Verify:**
  - database race tests: two simultaneous first answers for the last spot admit exactly one
  - replay tests: the same submission twice gives one membership
  - privacy tests: the shared roster carries no tokens, and no Venture table holds a Crew member’s phone number or email address (an account’s email stays in Supabase Auth)
  - browser flows for two members named Maya, a submission with no name, **Continue with Google**, **Log in or sign up with email** and sign up each returning to the same invitation with name and photo filled in, then reopening the same entry on a second browser, same-browser restore, the manage link in a fresh browser, and remove-then-rejoin
  - the PRD June 4–14 calendar example, with keyboard access, screen-reader names, both themes and phone width
  - database tests: an answer can't include a day that isn't proposed, and a revised proposal asks for a fresh answer
- **Needs first:** M1, D5, D12.
- **Risks:**
  - A forwarded group link can reach people the Planner didn’t expect. **Max crew opt-ins**, **Remove from Crew** and the cutoff are the controls, as the PRD intends.
  - Token leakage. Only digests of private tokens are stored (the forwardable group link's token is readable by its Planner), tokens are kept out of logs, and the redaction tests are part of CI.

### M3 · Sharing and the Venture card

**Goal:** the Planner invites the Crew from their own phone, and the link shows a Venture card in the chat the group already uses. ifcancan sends nothing (D4).

- **Build:**
  - **Launch Venture** at the end of Schedule: the draft kept through sign-in, a retried launch returning the same Venture through a stable operation key, and **Log in** on the homepage when signed out ([LAUNCH-05](user-stories.md#launch-05)).
  - **The share panel:** **Invite your Crew** opens a panel with the Venture card preview; the first time it asks for **Max crew opt-ins** and, for fixed dates, **RSVP by** ([LAUNCH-04](user-stories.md#launch-04), [CREW-08](user-stories.md#crew-08)), and its **Share** opens the share menu below.
  - **Invite your Crew** after launch and on **Who**. On a phone: the Web Share API with a short message and the group link, so the Planner picks any installed app (Messages, WhatsApp, Discord, Slack, Messenger and so on) and the people or group chat. On a computer: ifcancan’s own menu, led by **Copy invite**, which copies the message and link for any app (Discord, Slack, Facebook, WhatsApp, TikTok); **More apps** calls `navigator.share` where the computer has it; **Email** is a `mailto:` link that opens the Planner’s own email app ([LAUNCH-06](user-stories.md#launch-06)). Copying shows a confirmation, and where the clipboard is blocked the text is shown selected to copy by hand. Nothing records who it went to.
  - **The message:** only the link, so the chat shows just its preview: the title large in the picture, and under it, in the chat's own type, “Pick your dates by Sun, Dec 20.” (“Fri, Jan 22 – Sun, Jan 24. RSVP by Sat, Dec 19.” for a fixed or locked date, PRD v0.58). The proposed dates are in the preview's description. **Email** keeps the dates and the deadline, for example “Cabin weekend? Pick the dates that work for you by Fri, Dec 11.” (PRD v0.54)
  - **The Venture card:** the D1 Worker serves the preview tags and a card image for `/invite/:token` from preview-safe fields only. The card is a 35 mm slide (PRD v0.71): a paper mount, slightly turned, with the title stamped in brick capitals, the five lit waves printed in two inks in its window, and the dates at its foot. A long title shrinks, then uses two lines, then ends at a whole word with “…”; the window never moves and no shape touches the text. At most two proposed date ranges show, always the first two in the order the Planner proposed them; more appear as **+N more**, and if two ranges don’t fit, one range and **+N more** do. The Plan Board’s cover also carries the deadline (PRD v0.71). The invitation page shows dates in the visitor’s own format ([design system](design-system.md#9-header-hero-and-waves), [CREW-07](user-stories.md#crew-07)).
- **Closes:** LAUNCH-05, LAUNCH-06, CREW-07.
- **Verify:**
  - browser tests: on a phone, the share call gets the message and the group URL; on a computer, the menu shows **Copy invite** first, then **More apps** only where `navigator.share` exists, then **Email**, all with the same text; a blocked clipboard falls back to selected text; a double-tapped launch creates one Venture
  - Worker tests: the tags and image hold only the listed fields, in both themes and in month-first and day-first formats, with no Crew name, brief, address, map or private token
  - image checks: in both themes, with the longest allowed title and dates, no wave or light shape overlaps any text
  - a preview fetch or an open takes no spot and creates no membership
  - real devices: Messages and WhatsApp previews on iPhone and Android; Slack, Discord, Facebook Messenger and TikTok messages on a computer and a phone; Mail; and a message with no preview. Which of these apps show the card, how long each caches it and which image sizes it accepts are unconfirmed until these tests run.
- **Needs first:** M2, D1 (the Worker on `orivoir.com`). Building and testing M3 doesn't wait on D14. The published privacy policy and terms do gate the first link sent to anyone outside the household, which is the R1 pilot.
- **Risks:**
  - Preview caching. An app may keep showing an old card after the date locks, because **Share the date** reuses the group URL. Test whether versioning the image URL refreshes it.
  - Computers list few chat apps in their share menus. **Copy invite** works with any app, and it is tested.

### M4 · Date Decision and Lock-In

**Goal:** the Planner sees which stretches work for the Crew, locks a time, and everyone RSVPs on the same entry.

- **Build:**
  - **Planner's view:** live response pills, the countdown, and the two-layer heatmap on the M2 calendar: counts per day, and stretches of the length ranked by who can make all of them, then part, then earliest first, with **N for part** when partial respondents picked different days ([DATE-01](user-stories.md#date-01)).
  - **Cutoff:** enforced on the server, the cutoff can be moved forward, and the proposed dates can be revised with fresh answers requested ([DATE-02](user-stories.md#date-02)).
  - **Locking:** **Lock this date** asks for **RSVP by** (seven days later by default, no later than three days before the start, or the start when that comes sooner) and saves the schedule, the deadline and the switch to planning in one transaction, with a stable operation key so a double tap locks once. Only after the server confirms does the screen show the locked card and **Share the date**, which opens the same share menu as **Invite your Crew** with a message and card built from the saved Venture, on the original group URL; the card is the same as a fixed-date launch’s. The card image address carries the schedule version. **Who** shows **Not shared yet** until the first completed share (a resolved `navigator.share` or **Copy invite**), then **Shared** with **Share again** ([DATE-03](user-stories.md#date-03), [CREW-08](user-stories.md#crew-08)).
  - **After the lock:** **Count me in** / **Can’t make it** for the whole Venture from the original link or the locked card, changeable until **RSVP by** ([DATE-04](user-stories.md#date-04), D6).
  - **Changing the date:** **Change the date** reuses the lock panel and saves the new schedule, the new **RSVP by**, a new schedule version and the reset of every RSVP in one transaction with a stable operation key, then offers **Let your Crew know** ([DATE-03](user-stories.md#date-03), D7). *Built first, for fixed and locked dates and with the share step after new proposed dates (Dot, December 23, 2026; PRD v0.57):* a database trigger resets every RSVP in the same save whenever a launched Venture's dates or times change, and refuses a new date once it has started (`20261223170000_m4_change_date.sql`). Saving the same dates again changes nothing, which stands in for the operation key; the card's picture gets a new address from its new fields, which stands in for the schedule version. The availability heatmap in the panel came with **Lock this date** (M4 part 3). Still to come: **Let back in**.
  - <a id="ticket-new-card-date-change"></a>**Design ticket: a new Venture card when the date changes** (Dot, December 23, 2026; Lane 2; after R1; not started). Dot's words: "when the venture date changes, and the user wants to update their crew, a whole new card is drawn."
    - **What the picture says (Dot, December 23, 2026):** the shared picture carries four lines, an exception to the title-alone picture (PRD v0.54) for date changes only; first invitations keep the title alone.
      - **[Title]**
      - **Has been changed.**
      - **[Planner] changed the dates to:**
      - **[changed dates] RSVPs are back open till [RSVP by]**
    - **Today:** the chat's preview is made again after a date change, but its picture shows only the title, so it looks the same as before; only the line under it changes.
    - **To settle in the design:** the words after new proposed dates, where the Crew picks days by **Opt in by** instead of RSVPing; the line under the picture, so it doesn't repeat it; how a long title and long dates fit at chat size; which later shares keep this picture; and whether the Plan Board and the invitation page show the new card too. It keeps the lit waves and the rule that no shape touches text ([design system](design-system.md) §9) unless Dot changes them.
    - **Order:** after R1 (Dot, December 23, 2026), so it doesn't hold up M4 or the R1 gate. Lane 2 mocks it up in both themes, Dot approves it, then the Build lane builds it with a PRD entry and acceptance criteria under [DATE-03](user-stories.md#date-03) and [CREW-07](user-stories.md#crew-07).
  - **Calendar reminders:** the Worker serves a read-only, cached calendar feed per Venture (`METHOD:PUBLISH`, a random token stored as a digest, separate from the group link’s) and a one-time .ics file, with card-safe fields in the Venture time zone, a stable UID per event and a higher SEQUENCE on each change. The Planner’s feed has its own token and adds **Check in with your Crew**. The invitation shows **Get a reminder before [Opt in by]** before anyone answers ([CREW-11](user-stories.md#crew-11), [Calendar reminders](calendar-reminders.md)).
  - **Planner nudges:** the nudge card with **Send a reminder** and its fixed messages, names before **RSVP by**, and **Let your Crew know** after a D7 change, all through the **Invite your Crew** share menu ([CREW-12](user-stories.md#crew-12)).
  - **Cancelling:** **Cancel Venture** sets `cancelled_at` once, with a stable operation key, on the Venture and its child Ventures together. Only after the server confirms does **Let your Crew know** open. Every link shows **[Title] was cancelled.**, the Worker serves the card with **Cancelled** at a new image address, and the feed marks each event cancelled without alarms until the original end date ([CREW-13](user-stories.md#crew-13)).
  - **RSVP by:** enforced on the server in the Venture time zone. When it passes, a member without an RSVP lapses: they see **This Venture has departed.** (with **Request to follow** from M7), show as **Didn’t respond** on **Who**, and their spot opens. **Let back in** makes the entry active again with its earlier answers ([CREW-08](user-stories.md#crew-08)).
- **Closes:** DATE-01, DATE-02, DATE-03, DATE-04, CREW-08, CREW-11, CREW-12, CREW-13, CREW-14.
- **Verify:**
  - the PRD June 11–13 example (**4 for all 3 days · 1 for Saturday only**, then **5 for all 3 days**)
  - stale tabs after cutoff and after an early lock
  - card and message parity between a fixed-date launch and a lock for the same schedule
  - **RSVP by**: a lock on Saturday, December 12 offers Saturday, December 19; the server refuses a date later than three days before the start; a lapsed member sees the departure screen and shows as **Didn’t respond**, and **Let back in** restores their answers and lets them RSVP
  - **Change the date**: a double tap changes once; a failed change changes nothing; every RSVP is pending afterwards with memberships and availability kept; a lapsed member stays lapsed; **Let your Crew know** appears only after the save; a cancelled or started Venture offers no change
  - unjoined people see the departure screen after the lock: **Nothing ventured, nothing gained…** once the cutoff has passed, **This Venture has departed.** after an early lock
  - a dismissed **Share the date** leaves the date locked and **Who** showing **Not shared yet**; a completed share (or **Copy invite**) shows **Shared** with **Share again**
  - a double-tapped **Lock this date** locks once; a failed lock changes nothing; **Share the date** isn’t offered until the lock is saved; the message and card match the saved schedule
  - the locked card’s image address differs from the invitation card’s
  - the feed and file hold no location, Crew names, private links or contact details; a feed fetch takes no spot and isn’t a visit; resetting the feed token stops updates
  - cancelling: a double tap cancels once; a failed cancel changes nothing; only the Planner can cancel; a child Venture is cancelled in the same transaction as its main Venture, and its Planner sees **[Side plan] was cancelled because [Venture] was.** with its own **Booked** list and **Let your Crew know**; the group link, a private link and the Viewer projection show only the cancelled screen’s fields; a stale tab’s answer, RSVP or idea is refused; the feed’s events read “Cancelled: [Title]” with STATUS:CANCELLED, a higher SEQUENCE and no alarms, and are gone after the original end date
  - the nudge card appears only in the two days before a deadline, its messages match the saved Venture, and it names only members who opted in without RSVPing
  - real devices (Google Calendar web and Android, Apple Calendar iPhone and Mac, Outlook): alarms kept, a subscription shows a lock and a cancel, a re-downloaded file updates or duplicates, and whether the share menu suggests the last group chat
- **Needs first:** M3. D6 and D7 are decided (December 11, 2026).
- **R1 gate:** at the end of M4, run the friends-and-family pilot. Before the first link goes to anyone outside the household:
  - production Supabase is on the Pro plan (D2)
  - Cloudflare is on Workers Paid (D1)
  - Resend's sending domain is verified and set as Supabase's SMTP, so sign-in codes reach people other than the project team (D3)
  - production's Vault holds a sending-only Resend key as `resend_api_key`, so spot emails are sent (PRD v0.67)
  - Google sign-in works on production: its OAuth client lists production's callback, production's Supabase has the Google provider and the `https://orivoir.com/login*` redirect URL, Google has verified the app's name and logo, the app is published out of **Testing** so anyone can sign in, the consent screen's user support email is `customersupport@orivoir.com` instead of a personal address (Dot, December 13, 2026), the Google Cloud project has no billing account linked, and Supabase's custom auth domain shows an `orivoir.com` address on Google's screen (PRD v0.40)
  - the privacy policy and terms are published to production, and the policy's effective date is set to the day they go live (D14)
  - the D15 measures are in place. Test 11 filled spots out of 20 against the 55% threshold, then 10 of 20. Neither a headcount change nor a repeated response adds a spot.

### M5 · Plan Board

**Goal.** A Planner can plan alone or open selected questions. Collaborators can suggest ideas, active Crew can vote and divide supplies, and the Planner locks choices onto the itinerary.

- **Build:**
  - **Board and decisions.** Both schedule modes open the board. Keep a direct entry locked without a poll, or open an editable question for Collaborator suggestions and Crew voting. Support relative days, calendar days, **Whole Venture**, optional time windows, limits and notes, and stays across nights. Keep Food prompts separate from restaurant searches ([BOARD-01](user-stories.md#board-01)).
  - **What to bring.** Move the Planner’s requests to Venture-wide gear records. Require active membership for claims. Make item edits, releases, conflicts and member removal safe across sessions. Keep private packing local and print quantities without names ([BOARD-09](user-stories.md#board-09)).
  - **Ideas:** one **Add Idea** form for manual entry, links and provider JSON, mapped to the common option schema, with one carousel per decision ([BOARD-02](user-stories.md#board-02)). Dates and limits are inherited. Only **Food → Eat out** shows **Find a table** to the Planner and Collaborators: an OpenTable search URL built from the broad area and, where OpenTable supports them, the locked date, the decision's time window and the planning headcount, with no names, title, brief or links. No tracking parameters until D17. Opening it records the D15 **search opened** event; on return, **Found something? Add it here** opens **Add Idea**, and ideas added there are saved with origin `search`. Every option gets its `origin` from how it was added ([BOARD-02](user-stories.md#board-02), [BOARD-03](user-stories.md#board-03)).
  - **Support and locking:** 👍 support through accounts or private access ([BOARD-04](user-stories.md#board-04)). **Lock this option**: **Locked in**, the locked option first, the itinerary updated in the same transaction ([BOARD-05](user-stories.md#board-05)).
  - **Itinerary details:** exact time, window or **Time TBD**; the location as text with **Open in Maps**; with coordinates, **Show map** loads MapLibre through a dynamic import in the single `MapView` component and draws the pin; coordinates from the provider, then a pin the Planner drops or confirms with **Drop a pin**, then the geocoding fallback (D11), saved with `coords_source`; **Booked** with one reminder when switching away ([BOARD-06](user-stories.md#board-06)).
  - **Booking click-out:** the Planner, Collaborators and Attendees can open a locked option's source link. Opening it records the D15 click-out event and changes nothing else ([BOARD-07](user-stories.md#board-07)). No paid links (D17).
  - **Venture brief and starters:** the brief at the top of the board, edited by the Planner and readable by the crew; kept out of the Viewer projection and every card, preview and message; the imported draft shown only to the Planner until **Share with crew** ([BOARD-08](user-stories.md#board-08)). Starters on an empty board by Venture length ([BOARD-01](user-stories.md#board-01)).
  - **Collaborators and launch:** after a logged-in member answers, **Send [Planner] a request to be a Collaborator?**; the Planner’s **Approve** or **Not now** at the top of **Who**; linking a guest entry with a verified account plus the member's private credential ([CREW-03](user-stories.md#crew-03)). Both schedule modes open the Plan Board ([LAUNCH-02](user-stories.md#launch-02)).
  - **Plans:** every Venture's one working plan; **Suggest another plan**, comparison, plan support with reconfirmation, **Choose this plan** and **Other plans**; ideas on relative days (Day N) and undated ideas; adding ideas to a draft before launch ([FLOW-01](user-stories.md#flow-01)).
  - **Next action:** one primary action per person, **Ask the Crew** to feature an open decision, the names behind support counts for the Crew, and distinct interest, support, availability and RSVP states ([FLOW-02](user-stories.md#flow-02)).
  - **Collaborators-only screen:** a member who isn't a Collaborator taps **+ Add an idea** and sees **Only Collaborators can add ideas.** before writing anything, with **Log in or sign up** (or the Collaborator request when logged in) and **Return to the Venture as a guest**. Log in returns to the same decision with the request ready and unsent ([FLOW-03](user-stories.md#flow-03)).
  - **Migration:** existing Explore candidates and the itinerary move into decisions and options under D8, inside one chosen plan per Venture. Shape it answers imported in M1 appear as the Planner-only draft brief.
- **Closes:** LAUNCH-02, CREW-03, BOARD-01–09, FLOW-02.
- **Verify:**
  - the PRD Saturday Dinner acceptance check (Maya adds a link, Jules supports two options, a lock with no votes, Jules's RSVP unchanged, the itinerary window with the address, **Open in Maps** and **Show map**, switching away from a booked choice)
  - a full dinner itinerary with no question, two potluck dishes retained, and **Find a table** available only for **Eat out**
  - a guest and a signed-in member split one request, release a unit and race for the last unit in separate sessions. Only one claim succeeds. Removal revokes further changes. A duplicate has no commitments and print has no names
  - the lodging check (one stay covering Friday and Saturday nights; a $360 cabin counts once)
  - linking keeps the member's spot, answers and votes
  - the PRD Collaborators-only check: Jules sees the screen before writing anything; **Return to the Venture as a guest** changes nothing; log in comes back to Saturday Dinner with the request ready and unsent; a Viewer never sees **+ Add an idea**
  - the PRD **Ask to collaborate** check: a member who logged in can't add an idea until the Planner approves, one request per member per Venture, and **Not now** sends nothing and leaves **Approve** on the member's row
  - a Plan Board session that never taps **Show map** or **Drop a pin** makes no map or tile requests
  - without provider coordinates, a pin the Planner drops or confirms is saved with `coords_source` `planner_pin` and no geocoder request is made; with neither, the geocoder's result is saved as `geocoder`
  - the dynamic import keeps MapLibre out of the main bundle
  - a Viewer of a Venture whose stay is a private home gets no coordinates for it
  - the PRD [Paid booking links](prd.md#paid-booking-links) acceptance check: opening a locked option's link records exactly one event with only the option ID, decision kind, member or account ID and timestamp, and leaves RSVP, support and **Booked** unchanged, for a Planner, a Collaborator and an account-free Attendee
  - the opened URL is exactly the saved source URL
  - **Find a table** on an `eat` decision builds an OpenTable search with the area, and after date lock the date, time window and party size; it carries no names, title, brief, links or tracking parameters, and manual entry still works beside it
  - opening **Find a table** records exactly one **search opened** event with only the decision ID, kind, provider, member or account ID and timestamp; an idea added through **Found something? Add it here** is saved as `search`, a pasted link as `pasted`, a typed idea as `manual` and a shared Gemini draft as `ai`; origin never changes order, support or the locked choice (the PRD funnel acceptance check)
  - the PRD brief acceptance check: the crew sees the brief; a Viewer's data, invite cards, previews, emails and texts don't include it; a one-evening Venture with no decisions offers no **A place to stay** starter
  - an imported draft brief is invisible to Collaborators and Attendees until the Planner taps **Share with crew**, and holds no kids answer
- **Needs first:** M4, D8, D11.

### M6 · Shared Budget

**Goal:** the crew sees what the plan costs, what's confirmed and what's still unknown.

- **Build:**
  - price and basis on option cards; **Adds $120 to the plan** before locking a replacement ([BUDGET-02](user-stories.md#budget-02))
  - quantity overrides; confirmed bookings keep their price and quantity; **4 tickets confirmed** and the gap ([BUDGET-03](user-stories.md#budget-03))
  - **Cost TBD**, **Free**, confirmed replacing an estimate exactly once, and the amount over target ([BUDGET-04](user-stories.md#budget-04))
  - included vs. excluded costs, the scope beside the rollup, and the **average per person** (the first two bullets of [BUDGET-05](user-stories.md#budget-05))
  - **All selected costs confirmed** ([BUDGET-06](user-stories.md#budget-06))
  - the budget engine moves its calculation to the server view (5.3)
  - only the chosen plan's costs count toward the working budget; other plans show their own estimates ([FLOW-01](user-stories.md#flow-01))
- **Closes:** BUDGET-02, BUDGET-03, BUDGET-04, BUDGET-06, FLOW-01.
- **Verify:** the cabin weekend table in [user stories](user-stories.md#budget-06): $460 → $510 → $720 confirmed, a $120 average for six, with the pill at $150 per person throughout.
- **R2 gate:** at the end of M6, run the pilot and report the R2 measure together with the paid-link funnel (searches opened, ideas with origin `search`, locked, **Booked**) and how often locked options' booking links were opened. That report is the evidence for D17.

### M7 · Follow

**Goal:** people who missed joining can ask to follow, and the Planner controls who sees the plan.

- **Build:**
  - **Request to follow** on the departure screen and the group landing page, both signed in and signed out (email then private button)
  - **Invite to follow**: the Planner shares the Venture’s follow link (`/follow/:token`) from their own phone, with the same share menu and card as **Invite your Crew**; it opens **Request to follow** and never joins the Crew. ifcancan sends no Viewer invitations.
  - single-use, expiring action tokens that survive email scanners
  - **Request sent**, with one request per account no matter how many taps
  - approve, decline and revoke ([VIEW-02](user-stories.md#view-02))
  - **My Ventures → Following** with the redacted, read-only plan ([VIEW-03](user-stories.md#view-03))
- **Closes:** VIEW-01–03.
- **Verify:**
  - a scanner or preview fetch submits nothing
  - a follow link opens **Request to follow**, never the join form, and a request from it still waits for approval
  - two taps create one pending request
  - approval shows the Venture in **Following** on another signed-in device
  - revocation blocks saved direct links
  - Viewer API responses contain no redacted fields (tested at the database, not only in the UI)

### M8 · Child Ventures

**Goal:** a Collaborator organizes a side plan for part of the Crew.

- **Build:**
  - start a child from the main Plan Board as a signed-in Collaborator with an active entry; context comes from the main Venture; dates must fit; one level only ([CHILD-01](user-stories.md#child-01))
  - invite only from the main Crew, who open the side plan from the main Plan Board, with separate RSVPs; ifcancan sends nothing ([CHILD-02](user-stories.md#child-02))
  - request inclusion, Planner approval, a linked summary on the main itinerary, changes flowing through, and a review flag when the main dates change ([CHILD-03](user-stories.md#child-03))
  - a linked child cost counted once in the main budget (closes [BUDGET-05](user-stories.md#budget-05))
  - leaving or removal from the main Crew ends side-plan memberships ([CHILD-02](user-stories.md#child-02))
  - a member who isn't a Collaborator taps **Start a side plan** and sees **Only Collaborators can start side plans.** with the same choices as for ideas; nothing is created until they're a Collaborator ([FLOW-03](user-stories.md#flow-03))
  - **Past Crew** ([CREW-10](user-stories.md#crew-10)): **Let this Crew invite me again** after the gathering, with account creation for guests; **Invite Crew → Past Crew** and **Plan something together again**; fresh invitations whose destinations the inviting Planner never sees; **Don't invite me from this person again** on a Past Crew invitation; consent withdrawal
- **Closes:** CHILD-01–03, BUDGET-05, FLOW-03, CREW-10.
- **Verify:** the PRD kayaking check: six RSVPs on the weekend and four on kayaking; moving kayaking from 10 to 11 a.m. updates the main itinerary; the linked cost counts once.

### M9 · Gemini pilot

**Goal:** private, privacy-safe dinner ideas inside the Plan Board.

- **Build:**
  - **Connection:** the Planner enters a Gemini Developer API key, stored encrypted and readable only by the Edge Function. Collaborator access is off by default and set per Venture, with a request limit and usage display ([PILOT-01](user-stories.md#pilot-01)).
  - **Find dinner ideas:** the prompt context is built only from the locked date and time, the broad area, the budget and the requester's preferences, which start with the brief's feel and avoid lines and stay editable. Names, contact details, addresses and their coordinates, minors' details and links are filtered out. Responses are validated against a schema and shown as private drafts ([PILOT-02](user-stories.md#pilot-02)).
  - **Sharing:** **Suggest to crew** puts a draft on the board. A failure gives an actionable message and creates no cards ([PILOT-03](user-stories.md#pilot-03)).
- **Closes:** PILOT-01–03.
- **Verify:**
  - a test that the prompt context excludes every listed field
  - invalid JSON, an exhausted quota and an unavailable provider each create zero cards
  - Viewers can't generate or post
  - manual entry works with no key

## 7. Working rules for every milestone

- **Definition of done:**
  - every bullet of each closed story is covered by a test whose name starts with the story ID
  - the PRD acceptance checks for the milestone pass
  - docs are updated: the PRD and stories if a decision changed, the guides, the design system, and this plan's traceability
  - both themes are checked at desktop and phone widths
- **Tests:** Vitest for domain logic; database tests (row-level security, concurrency races, idempotency, redaction) against a local Supabase in CI; Edge Function tests with test transports, never real sends; Playwright flows named by story ID; real-device passes at the end of M2, M3 and M4.
- **Security:**
  - secrets only in Supabase and host settings
  - tokens stored as digests and kept out of logs and URLs in metadata
  - rate limits on sign-in, joining and sending
  - Planner address-book data never sent to the shared roster, Viewers, analytics or AI
- **Accessibility:**
  - keyboard and screen-reader paths for **Invite your Crew**, its fallback menu, and voting
  - contrast per the design system
  - every new animation (the departure-screen clouds included) wrapped in `prefers-reduced-motion: no-preference`, with the existing transitions brought in line during M2
- **Changes stay small:** each pull request is reviewable on its own and leaves `main` deployable. A migration ships with its tests and a way to roll it back.

## 8. Not in MVP v1.0

These are recorded so they aren't built by accident:
- Transit legs and the 90-minute Shared Transfer Window (PRD *Remaining ideation*)
- **Roll the dice for a date** (PRD *Icebox*)
- **Photos on Past Ventures** (PRD *Icebox*)
- deeper provider integrations beyond links and supported JSON
- AI for lodging and activities, and other AI providers
- **Count me in for some days**, RSVPing for part of a locked Venture (PRD *Icebox*, D6)
- Side-by-Side Venture Showdown
- Native iOS and Android apps
- Paid links (gated by D17; [PAID-01](user-stories.md#paid-01) to [PAID-03](user-stories.md#paid-03)). Click-out measurement ([BOARD-07](user-stories.md#board-07)) is in MVP.

## 9. Document updates this plan calls for

- **PRD *Routing and data*:** describe the real stack: WILDSTROM CSS, no Tailwind, with Supabase introduced in M1 and MapLibre GL JS with OpenFreeMap tiles in M5 (D11, D12). (Done in PRD v0.21.)
- **PRD *Remaining ideation*:** record decisions D6, D7 and D4 once made, with dated revision-history entries. (Done: D4 in PRD v0.30, D6 and D7 in v0.36.)
- **PRD:** fix "lime primary actions" to match the accent decision (D12). (Done in PRD v0.21.)
- **[Venture launch](venture-launch.md) and [AGENTS.md](../AGENTS.md):** point to this plan for build order. (Done.)

## Sources checked November 21, 2026

- [Supabase pricing](https://supabase.com/pricing) and [project pausing](https://supabase.com/docs/guides/platform/free-plan-pausing): free projects pause after a week of inactivity; Pro starts at $25 per month per organization.
- [Supabase: custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and [production checklist](https://supabase.com/docs/guides/deployment/going-into-prod): the default email service is best-effort, for non-production use.
- [Twilio A2P 10DLC](https://www.twilio.com/en-us/a2p-10dlc) and [US SMS rules for 2026](https://intercom.help/whippy/en/articles/13178812-u-s-sms-regulations-2023-2026-and-what-you-need-to-know): carrier registration is required, and new toll-free registrations need a business registration number such as an EIN. D4 no longer needs these after December 3, 2026.

**Sharing (M3), checked December 3, 2026.**

- [MDN browser-compat-data, `Navigator.share`](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/Navigator.json): Safari 12.1 and later (Safari on iPhone follows Safari), Chrome on Android 61, Chrome on computers 128 (89–127 only on ChromeOS and Windows), Edge 93, Firefox on Android 79; Firefox on computers only behind a preference. Where it is missing, ifcancan shows its own menu.
- The legal note under D4 is general information gathered in this thread, not checked with counsel and not legal advice.

**Paid booking links (D17–D20), checked November 21, 2026.** Rates change; recheck before applying to any program.

- [Make Influence on Booking.com's program](https://www.makeinfluence.com/en/academy/booking-coms-affiliate-program-how-travel-creators-earn-commission) (secondary, undated): since June 2025 Booking.com routes affiliate sign-up to CJ, and CJ lists 4% on completed stays. Not yet confirmed on Booking.com's own affiliate page.
- [Expedia Group affiliate program](https://partner.expediagroup.com/en-gb/solutions/explore-our-affiliate-program): up to 4% on every eligible booking, promoting Expedia, Vrbo and Hotels.com from one account; commissions are subject to change. An undated secondary page ([UpPromote](https://uppromote.com/?p=22323)) claims up to 6% through the same program; this plan uses Expedia Group's own figure.
- [Viator creator program](https://partnerresources.viator.com/creator/): 8% on any experience booked within 30 days, paid once the experience is completed; canceled bookings earn nothing. Viator's [Awin listing](https://ui.awin.com/merchant-profile/11018) shows a 4% default commission and a 30-day cookie.
- [Travelpayouts on Booking.com](https://www.travelpayouts.com/en/offers/bookingcom-affiliate-program): accommodation commission is paid after the guest leaves the hotel and confirmed 60–90 days after checkout. The page lists both 5% and a 4% maximum without reconciling them.
- [CNBC, March 1, 2021](https://www.cnbc.com/2021/03/01/airbnb-ends-affiliate-program-as-it-ramps-up-host-recruitment-campaign.html): Airbnb closed its Associates affiliate program effective March 31, 2021.
- [Travel Tech Essentialist on Stay22](https://traveltechessentialist.substack.com/p/stay22-the-bridge-between-content): Airbnb's shutdown eliminated 80% of Stay22's booking inventory.
- [TicketSocket and Stay22, August 13, 2020](https://prnewswire.com/news-releases/ticketsocket-and-stay22-partner-to-empower-event-organizers-301112258.html): event organizers are paid as affiliates for lodging, parking and restaurant sales. No rates given.
- [Tripadvisor affiliate FAQ](https://www.tripadvisor.in/affiliates?tab=faqs): an affiliate can't earn commission on their own click-outs.
- [Marriott affiliate FAQ, 2019](https://www.marriott.com/marriottassets/Multimedia/PDF/Corporate/Marriott_Affiliate_FAQs_2019.pdf) (old): no commission on group bookings of 10–12 rooms; commission applies to completed stays of nine rooms or fewer.
- [FTC Endorsement Guides FAQ, May 2015](https://www.ftc.gov/system/files/documents/plain-language/pdf-0205-endorsement-guides-faqs_0.pdf): consumers might not understand that "affiliate link" means the person placing it is paid; the disclosure must be clear and conspicuous, and the closer to the recommendation the better. [Gordon Law, updated April 21, 2025](https://gordonlaw.com/learn/ftc-endorsement-guidelines/): "paid link" wording is given as an example that works, while "affiliate link" may not be as effective.

**Dining (Find a table), checked December 1, 2026.**

- [OpenTable restaurant FAQ](https://restaurant.opentable.com/?p=66408) and [OpenTable Australia](https://www.opentable.com.au/restaurant-solutions/?p=16516): restaurants pay cover fees for diners from OpenTable's affiliate network, and only for seated diners. The payout to affiliate partners was not found and is unconfirmed.
- [OpenTable partner portal FAQ](https://dev.opentable.com/partner-portal/faqs): reservation links come through a linking affiliate partnership, whose terms ask partners to show "Powered by OpenTable". Check the current terms, link parameters and approval for an app before PAID-01.

**Maps and coordinates (D11), checked November 22, 2026.**

- [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js): licensed under the 3-Clause BSD license. It began as an open-source fork of mapbox-gl-js before Mapbox switched to a non-open-source license in December 2020.
- [OpenFreeMap](https://openfreemap.org): the public instance is free with no limits on map views or requests; there is no registration, user database, API keys or cookies; commercial use is allowed. Attribution is required, and MapLibre adds it automatically.
- [Protomaps on Cloudflare](https://docs.protomaps.com/deploy/cloudflare): PMTiles sit in an R2 bucket and a Worker serves them as tiles. Edge caching works only when the Worker is on a zone on your own domain, not `workers.dev`, and R2 costs apply only on cache misses. R2 can have higher latency (500 ms or more). [Protomaps cost example](https://docs.protomaps.com/deploy/cost): about $11.45 a month for 10 million Worker requests, 1,000 GB of bandwidth (no charge) and 110 GB stored at a 50% cache hit rate, before any free tiers.
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/): no egress charges for any storage class. The free tier each month is 10 GB-month of storage, 1 million Class A operations and 10 million Class B (read) operations; then $0.015 per GB-month and $0.36 per million reads.
- [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started): no Google API key is needed. Search links use `https://www.google.com/maps/search/?api=1&query=…` with a place name, an address or `lat%2Clng`.
- [Mapbox Geocoding API](https://docs.mapbox.com/api/search/geocoding/): temporary results may not be cached. Permanent results may be stored, but require `permanent=true` and a credit card on file or an enterprise contract.
- [Geoapify pricing](https://www.geoapify.com/pricing): the free plan is 3,000 credits a day, and a simple geocoding request costs 1 credit. It allows commercial use in production, needs no credit card, and requires Geoapify and data-source attribution (it suggests a "Powered by" link near the output). [Geoapify's site](https://geoapify.com/) says its license lets customers cache, store and redistribute results, with attribution. Geoapify's formal terms document was not found or read.
- [OpenStreetMap Foundation geocoding guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Geocoding_-_Guideline): individual geocoding results based on OpenStreetMap are insubstantial extracts, so storing them doesn't trigger the ODbL's share-alike terms unless they are collected into a substantial copy of the database.
