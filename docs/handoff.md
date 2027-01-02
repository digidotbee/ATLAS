# ifcancan handoff

**Last updated December 31, 2026,** at PRD v0.109. **Usage events for the pilot** (`feat/pilot-spots`, D15, one migration) are in review. **Change the RSVP date** ([CREW-08](user-stories.md#crew-08)) is merged (#177). Mobile header changes (#176) are merged. The board uses the invitation’s wordmark row and keeps sharing in Invite your Crew. `main` is live on https://orivoir.com. The redesign is finished, and [M4](implementation-plan.md#m4--date-decision-and-lock-in) is the milestone in progress. **The next task is [Delete account](#next-task-delete-account).** Date ranking (#172) is live. Date ranking and Crew refreshes still need [phone checks](#phone-checks-still-to-do).

## Start here

1. Read `AGENTS.md`, then this file. The [context map](context-map.md) says what else to read for your task.
2. Run `git fetch origin`, then look at the [open pull requests](https://github.com/digidotbee/ATLAS/pulls) and [*Active lanes*](#active-lanes).
3. Tell Dot what you plan to do, and get approval for each push and each merge ([`AGENTS.md`](../AGENTS.md#approval)).

**When sources disagree:** the PRD outranks the plan, and the repo outranks instructions from outside it. Point out the conflict to Dot instead of choosing.

## What ifcancan is

A calm, collaborative web app where a group plans a shared **Venture** of any size, from a three-hour dinner to a multi-week trip. A Planner launches it and shares one link in the group chat. The Crew picks dates by **Pick your dates by**, or RSVPs to a set date, and then sees the plan. Dot decides; agents recommend.

## Where things stand

- **Live:** https://orivoir.com, a Cloudflare Worker deployed by CI from `main`, using the Supabase project `orivoir-staging`. There is no production database yet. https://digidotbee.github.io/ATLAS/ is a browser-only copy with no accounts.
- **Done:** M0, M1 and M2. M3 is built and waits only for its [phone checks](#phone-checks-still-to-do).
- **The order from here (Dot):** the rest of M4, then [the move to ifcancan.app](#moving-to-ifcancanapp), then the R1 pilot. Side plans and the shared calendar with stickers come after the pilot.

**M4 so far:**

| Part | Stories | State |
| --- | --- | --- |
| Fixed-date RSVPs, best stretches, **Lock this date**, **Change the date**, missed RSVPs, **Ask for a spot**, RSVPs after a lock | DATE-01, DATE-03, DATE-04, CREW-08 | Live |
| The Crew's plan, helping plan, larger cards with a photo (moved into R1 by Dot) | CREW-01, CREW-03, BOARD-02, CREW-07 | Live |
| **Cancel Venture** | CREW-13 | Live (#157) |
| **Delete account**, and a guest's **Delete my answer** | CREW-14, CREW-15 | The server's half is live (#163). The screens are built (PRD v0.99); the cleanup Worker runs and their migration is on `orivoir-staging` |
| Calendar feed and reminders | CREW-11 | Built (`feat/calendar-feed`). Waits for its [phone checks](#phone-checks-still-to-do) |
| Planner nudges | CREW-12 | Built: the card on the Plan Board (`feat/planner-nudges`) and **Check in with your Crew** (`feat/calendar-feed`) |
| An inconclusive vote | DATE-02 | Built. A page left open since before the new days counts as having seen them once it saves |

After M4, the plan's [R1 gate](implementation-plan.md#m4--date-decision-and-lock-in) lists what must be true before the first link goes outside the household.

## Next task: Delete account

Dot approved the policy, the technical design, the screens and building it in two pull requests (December 29, 2026). [Account deletion](account-deletion.md) has the rules, [how it's built](account-deletion.md#how-its-built), Dot's setup and what to do after restoring a backup. The stories are [CREW-14](user-stories.md#crew-14) and [CREW-15](user-stories.md#crew-15).

1. **The server's half** (PRD v0.97) merged in #163: the migration, the cleanup Worker and card pictures kept for a day.
2. **The screens** (PRD v0.99, `feat/account-deletion-screens`): **Delete account** in **Settings**, **Delete my answer**, the bare cancelled page, and a migration that opens the server's half.

On `orivoir-staging`, the cleanup Worker has its key and runs every minute, and the screens' migration ran (Dot, December 29, 2026). A new environment needs the [Worker's setup](account-deletion.md#setting-up-the-cleanup-worker) first: without it, an accepted deletion would never finish.

## Phone checks still to do

These close M3, and the last one CREW-11. Dot does them on real phones, each with a new message:

- A shared link hides its address in Messages, on Android and iPhone, and the line under the picture fits.
- The preview in WhatsApp, Mail, and Slack or Discord, and on an Android phone that gets the text from an iPhone.
- On an iPhone, **Share the date** into a chat that already has the invitation shows a fresh preview.
- A slow save, a failed save then a retry, and a cancelled share sheet. A slow save may open ifcancan's own menu instead of the phone's.
- A fixed date and several proposed ranges, across two browsers.
- A photo added on **Set the Scene** while signed out, then **Continue with Google** and **Launch Venture**: the card on the Plan Board has it (PRD v0.104).
- Calendar reminders on an iPhone, an Android phone and a computer: the event arrives with its alarm, and a subscribed one changes after the date does. Whether each app keeps the alarms is unconfirmed.

**Date ranking** ([DATE-01](user-stories.md#date-01), [DATE-03](user-stories.md#date-03)). Compare both production builds on the same phone and synthetic Venture. Record the first load separately, then time opening the Plan Board, opening Review dates and tapping a different day ten times each. Capture a performance trace and check that the highlighted dates, attendance and lock button agree.

**Crew refreshes** ([CREW-05](user-stories.md#crew-05), [CREW-09](user-stories.md#crew-09), [BOARD-02](user-stories.md#board-02)). On the same phone, compare opening and returning to Dates, Who and the Plan Board on a linked test Venture with and without photos. For one refresh each, expect one Crew call on Dates, two on Who and three on the board. Only Who signs photos, in one batch when needed. Record request names and counts only. Check sign-out and changing accounts with a refresh pending.

## Moving to ifcancan.app

**Not yet.** Dot bought `ifcancan.app` at Cloudflare on December 25, 2026, and on December 26 agreed to move just before the R1 pilot, after the remaining screens and M4. Until then the app is called ifcancan but lives at `orivoir.com`, and its emails (sign-in codes and spot requests) still say ORIVOIR and come from `mail.orivoir.com`. The code screen names that email's subject and sender so people can find it in Junk (`src/ui/SignIn.tsx`), so its wording changes with the move too. The draft policy and terms already say ifcancan and `ifcancan.app`, and are published with the move or after it.

The move is its own PR: the Worker's routes, the deploy address, the emails' sender and links (one migration), and the code email. It needs Dot's setup in Cloudflare, Supabase, Google and Resend first. The deploy token must include the `ifcancan.app` zone, or the deploy fails. Old invitation links need redirects from `orivoir.com` that keep the path. A new address is a new place to a browser: people log in again, and a signed-out Venture saved at `orivoir.com` doesn't move, so back up first.

Internal names stay as they are, because changing them would lose saved data or connections: the `ORIVOIR_*` variables, the Supabase projects, the Worker's name and the `orivoir:` browser keys.

## Active lanes

Several agent sessions can work at once, one per lane. Each has its own branch prefix and pull requests. Sessions can't see each other's chats, so they coordinate through `main`, open pull requests and this section. The rules are in [`AGENTS.md`](../AGENTS.md#working-in-lanes); finished work is in the [build history](archive/build-history.md#the-lanes-finished-work-to-december-29-2026).

| Lane | Owns | Branch prefix | Works on now | Leaves alone |
| --- | --- | --- | --- | --- |
| **1 · Build** | The milestone chain, migrations, dependencies and CI | `feat/`, `fix/` | [Delete account](#next-task-delete-account): merging the screens | Restyling existing screens, `src/wildstrom/tokens.json`, open-decision drafts |
| **2 · Design and quality** | The design system, accessibility and polish that changes no behavior | `design/`, `refactor/` | Nothing open. Waiting: the [new card when the date changes](implementation-plan.md#ticket-new-card-date-change), after R1 | `src/state/`, `src/storage/`, `supabase/`, `package.json`, CI workflows |
| **3 · Decisions and docs** | Drafts of open decisions, with a recommendation for each | `docs/` | D13, publishing D14, and the open paid-link rules | All code |

## Build notes

What a later change is most likely to touch. Notes on everything else are in the [build history](archive/build-history.md), by feature: [change the date](archive/build-history.md#change-the-date-and-let-your-crew-know), [best stretches](archive/build-history.md#best-stretches-on-review-dates), [lock this time](archive/build-history.md#lock-this-time), [missed RSVPs](archive/build-history.md#missed-rsvps-and-let-back-in), [ask for a spot](archive/build-history.md#ask-for-a-spot), [RSVPs after a lock](archive/build-history.md#rsvp-after-the-date-is-set), [ask to come back and notices](archive/build-history.md#ask-to-come-back-and-notices), [link previews](archive/build-history.md#m3-part-3-as-built), [sign-in](archive/build-history.md#m1-part-2-as-built) and [hosting](archive/build-history.md#m1-part-4-as-built).

### Usage events

Dot chose an events table for the pilot (December 31, D15, [Pilot measures](pilot-measures.md)). Triggers on `memberships`, `availability` and `ventures` record answers and the first share; `record_tap` takes the three taps. All go through `record_event`, which writes only between the dates in `public.pilot`, empty until the pilot. `tidy_deletions` empties `events` once it ends. Add a new event's name to the table's check and to the guide.

### Answers for several people

Dot asked for it and chose a number only, behind **Bringing anyone?** (December 29, [PRD v0.103](prd.md#revision-history), [CREW-06](user-stories.md#crew-06)). `memberships.party` is the number. Count spots with `spots_taken`, never by counting rows, and check an answer with `party_room`. In the browser, `peopleIn` counts people. An answer from a page that names no number keeps the one saved. The migration is `20261229080000_party_size.sql`, after `20261229070000_new_dates.sql`; it replaces four functions with ones that also take a number, so the live client keeps working once it runs, and the new client needs it first. A later migration that recreates `invitation`, `my_response` or `crew_roster` must start from these.

### Cancel Venture

Only the Planner cancels, from the bottom of **Edit Venture**, and it's final ([PRD v0.93](prd.md#cancelling-a-venture), [CREW-13](user-stories.md#crew-13)). `cancelVenture` in `useCloudVentures.ts` saves through `write_venture` before anything changes on screen, so a failed save leaves the Venture live. `ventures.cancelled_at` keeps the server's first time. After that a trigger (`ventures_keep_cancelled`) keeps the row as it was, except having told the Crew, and `refuse_when_cancelled` refuses every write to the Crew's tables, ideas and proposed dates. A new table the Crew writes needs that trigger too. `invitation` and `invite_preview` return only the title, dates and Planner's first name, `crew_plan` and `crew_ideas` return nothing, and `invitation_photo` stops the photo everywhere. `TripView` shows `CancelledBoard` instead of every Venture page.

**Exit Venture** shows only where **Cancel Venture** doesn't (`canCancel`; Dot, December 28).

The migration is `20261229020000_cancel_venture.sql`, after `20261229010000_venture_photos.sql`; the client reads `cancelled_at`, so it must run first. Not built: side plans (M8), **Following** and the calendar feed, which don't exist yet. A cancelled Venture is kept until its cleanup job exists, or until its Planner deletes their account.

Merged in #157 and live (December 29).

### Helping plan

Dot chose this from mockups and then asked that a day also divides by time (December 28, [PRD v0.90](prd.md#revision-history), [CREW-03](user-stories.md#crew-03), [BOARD-02](user-stories.md#board-02), [BOARD-06](user-stories.md#board-06)). Merged in #155 and live. `ask_to_help` marks the member's row (`memberships.help_request`), and `set_helps_plan` sets `role` to `collaborator` or takes it back. The Planner can also turn on **Can add ideas** on **Who** for anyone who logged in, without a request (Dot, December 28). Ideas live in `crew_ideas`, which nobody reads directly: `crew_ideas()` serves the Crew by first name and `planner_ideas()` the Planner. A Collaborator never writes `planning_data`. **Add to the plan** (`planIdea` in `board.ts`) saves an item with the idea's own ID, and `open_ideas` leaves out any idea whose ID is in the plan, so there's one save and nothing to keep in step.

Times within a day are `when` on a board decision (`morning`, `afternoon`, `evening` or HH:mm); a chosen option's own `time` comes first (`entryWhen`). `byPart` in `dayParts.ts` orders a day for the board, `CrewPlan` and the one-sheet, and `dividesDay` says when it gets headings: only once the Planner chose a part of that day (Dot, December 28). `crew_plan` now returns `part`. The migration is `20261228230000_help_plan.sql`; the live client keeps working once it runs, and without it the new **Who** and Plan Board can't load the Crew.

Not built: the Planner's own open questions still don't reach the Crew, nobody votes on ideas, and a request to help shows on the Plan Board and **Who**, not on **Home**.

### The Crew's plan

Dot chose this from a decision card (December 27, [PRD v0.87](prd.md#revision-history), [CREW-01](user-stories.md#crew-01)). `crew_plan(group_token, response_token)` picks what's decided out of `planning_data` for one member who holds a spot and isn't **Can't make it**; everything else stays in the database, and the SQL test plants the word SECRET in each field that must not leave. `CrewPlan.tsx` draws it under the answer in `InvitePage`. If the read fails, the page stays as it was. `keep_response` links a guest's entry to the account they log in with. The tap on **Log in or sign up** is remembered for the tab (`isKeeping`), so a shared phone never links someone else's answer by itself. The migration is `20261227040000_crew_plan.sql`; the live client keeps working once it runs, and without it the new client shows no plan.

### Larger Venture cards

Dot moved larger Venture cards with an uploaded photo into R1 (December 28, [PRD v0.91](prd.md#crew-opt-in-and-sharing), [CREW-07](user-stories.md#crew-07)). Part 1, the larger slide, has no migration: every use shares one window, 900 × 600, in `src/domain/card/layout.ts`, and the chat's picture is the invitation's slide on `--deep`, 1200 × 960. Dot saw the whole slide in a chat (December 28; which app and phone wasn't said). If another app trims it, the fallback is the same slide, smaller, in the old 1200 × 628.

Merged in #153 and live (December 28).

Part 2, the photo ([PRD v0.92](prd.md#crew-opt-in-and-sharing)), is merged in #154 (`feat/venture-photo`). `VenturePhoto.tsx` adds, moves and removes it, from the card’s own window and a modal on the Plan Board and **Set the Scene** (PRD v0.104, `feat/photo-on-card`, no migration). A photo picked before launch waits in `src/storage/draftPhoto.ts` through log in, and `NewTrip.tsx` uploads it after the launch and before the board opens; if that fails, `offerAgain` opens the board’s modal with it. `photo.ts` crops and re-saves it in the browser; `src/cloud/photos.ts` keeps two files per photo in the private `venture-photos` bucket: the framed picture, and the whole photo for **Move**, which only the Planner reads. `photo_path` and `photo_position` go through `write_venture` like any other edit; a payload without them keeps the photo, so older tabs are safe. The invitation loads `/invite/<token>/photo.jpg` from the Worker, which reads the bucket with the link in the `x-invitation-token` header; the bucket's policy checks it (`invitation_photo`). Checked against a local Supabase and the Worker's own runtime, and live by Dot (December 28): adding a photo, the whole slide in the chat's picture, and the photo on the invitation. The Worker asks the database before serving any picture with a photo, so a removed one stops at once. If deleting old files fails twice, they stay, private to the Planner, until the next photo change or the Venture is deleted. The migration is `20261229010000_venture_photos.sql`, and it must run before the client deploys, which reads the new columns.

### Older tabs can't overwrite

Dot chose this from a decision card (December 26, [PRD v0.76](prd.md#revision-history), [LAUNCH-03](user-stories.md#launch-03)). Each saved version of a Venture has an ID, `ventures.revision`, renewed by every change, **Make room**'s included. A save names the versions it was made from (`made_from`) and its own new ID (`saving_as`). If the Venture has moved on, `write_venture` writes nothing and returns the newer row, or `gone` if it was deleted. The tab shows that version with a notice that stays until **Got it** (`replaced` in `useCloudVentures.ts`, the banner in `App.tsx`); signing out stops once so the notice is seen. A save whose answer was lost keeps its ID, so a retry is never refused by the tab's own earlier save. **Make room** and **Take back the spot** now reload the Venture instead of editing this screen's limit. A window also loads newer versions when it gets focus, so a refusal should be rare. Edits aren't merged: whatever was typed in the older tab since its version is lost, and the notice says so. The migration is `20261226210000_refuse_outdated_saves.sql`; the new client reads `revision`, so it must run first. A tab still running the client from before this isn't checked until it reloads.

### Venture saves and Crew responses

[Architecture sprint 2](architecture-sprint-2.md) separates store, screen and card logic. Launch and autosave now commit proposed dates with the Venture. Sharing waits for the save. Merged in #117. Its migration, `20261221230000_atomic_venture_write.sql`, is on `orivoir-staging` (Dot checked that `write_venture` exists, December 22); apply it to any other database before that database's client deploys. The linked notes include verification and rollback steps.

The [save and invitation fixes](save-and-invitation-fixes.md) cover cloud edits during sign-out, refresh, launch and deletion, rejected availability changes and RSVP deadline validation. Review the store changes together.

### Ready for many people

Dot asked for performance and bugs to be addressed now, so the app can grow to 1,000,000 people (December 26). Merged in #140, with nothing a person would see changed:

- **Database:** `20261226200000_scale_indexes.sql` adds the five missing foreign-key indexes. On a made-up database of 1,000,000 accounts, the notices check that every signed-in tab makes each minute went from about 37 ms to 3 ms, deleting a Venture from 788 ms to 1 ms and deleting an account from 1 second to 1 ms. `supabase/tests/sql/scale_indexes.sql` fails if a new foreign key has no index.
- **Saves:** an edit waiting to save is sent when the tab is hidden, and small saves are marked to outlive the page (`fetchPastClose` in `repo.ts`), so closing the app right after an edit is less likely to lose it. Not checked on a real phone.
- **Invitation Worker:** a slow database holds the page for at most 3 seconds, extra words on a picture's address no longer draw it again, a `$` in a title previews as typed, and a very long title no longer slows the card.
- **Hosting:** built files are kept by browsers for a year (`src/buildHeaders.ts` names each file in `_headers`), and every page carries security headers (`public/_headers`, `src/worker/headers.ts`). `script-src 'self'` blocks scripts from other sites: a map, a CAPTCHA or an analytics script needs its address added in both files, including a script Cloudflare injects itself, such as Web Analytics.

Nothing yet limits how many Ventures or guest answers one person can create; Dot chose to leave limits until the pilot (December 26).

## Waiting on Dot

These happen outside the repo. Agents never ask for keys in chat: Dot enters secrets in GitHub, Supabase or Cloudflare directly.

- **Emails about late deletions (PRD v0.97):** two Cloudflare secrets, `ALERT_FROM` and `ALERT_TO`, and a domain set up for sending ([steps](account-deletion.md#setting-up-the-cleanup-worker)). Until then a late deletion shows only in the cleanup Worker's logs.
- **Emails about spots (PRD v0.67):** create a sending-only Resend key and save it in `orivoir-staging`'s Vault as `resend_api_key`. The site works without it, but nobody is emailed.
- **The pilot's dates (D15):** one line of SQL in production, once the policy is published ([how](pilot-measures.md#starting-and-ending-the-pilot)).
- **Production, before the first real invitation (D2):** A Free account can have only two active projects, which dev and staging use, so `orivoir-prod` goes in a separate organization on the Pro plan, in the same region. Pro's $10 compute credit covers one Micro project, so the bill stays about $25 a month ([pricing](https://supabase.com/pricing), [billing](https://supabase.com/docs/guides/platform/billing-on-supabase)). Keep the spend cap on.
- **Publishing the privacy policy and terms (D14):** the pages are built (PRD v0.107) and hidden, links included, until no `[[bracket]]` is left in [`legal/privacy.md`](legal/privacy.md) or [`legal/terms.md`](legal/terms.md). To review them, build with `ORIVOIR_LEGAL_DRAFTS=1`. Still to fill in: the registered business's details (Dot), and the production database's region and plan. The deletion lines match what was tested on a local copy on December 31, 2026; no deletion has run on the hosted services, so the policy promises no timing. Fill in the effective date last: merging it publishes both. They gate the R1 pilot. A lawyer hasn't reviewed them.

### Migrations

Dot runs each new migration by pasting it into `orivoir-staging`'s SQL Editor, **before** the pull request that needs it merges. Ask for it plainly, and get a yes that it ran: a merge without it breaks the live site.

**All 32 files in `supabase/migrations/`, through `20261229080000_party_size.sql`, are on `orivoir-staging`** (Dot, December 29, 2026). `20261231180000_usage_events.sql` (D15) comes next and hasn’t run there. The live client works without it. Any other database needs them all, in file-name order, before its client deploys, and `20261229050000_open_account_deletion.sql` only once its cleanup Worker has a key and has run. Because they were pasted, a CLI workflow must first mark them applied with `supabase migration repair --status applied`. The [setup history](archive/build-history.md#setup-and-migrations-dot-finished) has each date and what Dot set up in Supabase, Resend, Google and Cloudflare.

## Open decisions

Plan section 4 has each recommendation. Record Dot's choice in the *Decisions made* log, and update the PRD, stories and guides in the same PR.

| Decision | Blocks |
| --- | --- |
| D13 · Gemini pilot scope and key storage | M9 |
| D14 · privacy policy and terms: pages built, hidden until [their brackets are filled in](#waiting-on-dot) | the R1 pilot (M3 is built without them) |
| D16 · order after R1 | M5 onward |
| D17–D20 · paid links (dining, lodging and activities; **Find a table** and the funnel D17 reads added in PRD v0.28) | after MVP |

**Open from PRD v0.30:** where **Past Crew** sits beside **Invite your Crew**, before M8. (The invitation page’s theme and **RSVP by** on fixed dates were decided in PRD v0.37.)

**Open product question:** should ifcancan collect children's ages for planning and headcount? No story asks for them, and the app deletes saved ages on load (#37). Collecting them would need a PRD decision, a story and a code change.

## Rules that never bend

`AGENTS.md`, the PRD and the plan are the sources; this is a summary.

- **Approval:** see [`AGENTS.md`](../AGENTS.md#approval). Nothing leaves your workspace without Dot's explicit word.
- **Docs move with decisions:**
  - A changed decision updates the PRD (with a dated revision-history row), the affected stories, the guides, the plan's traceability and the *Decisions made* log, all in the same PR.
  - A UI change updates the stylesheet that owns the component and `docs/design-system.md` together (and the canonical token map plus generated CSS if values change) and adds a design-system change-log line.
- **Small PRs:** each one cites its story IDs, leaves `main` deployable, and passes CI before it merges.
- **Vocabulary:**
  - Say **Venture**, never "trip" or "event", in UI copy and new code.
  - Legacy names stay: `TripView.tsx`, `NewTrip.tsx`, the `atlas:` storage keys and the package name. Renaming the storage keys would strand saved Ventures.
  - There are four MVP roles: **Planner**, **Collaborator**, **Attendee** and **Viewer**.
  - Use the PRD's bold UI strings word for word.
- **Style:** ifcancan's own look, in hand-written CSS (the ordered `src/theme.css` entry point and its modules in `src/wildstrom/`, a folder still named for the retired look), with one look for everyone. Every part that expands, new ones included, uses `Reveal` ([design system §10](design-system.md#10-motion)). No Tailwind or other CSS framework, and no color or font changes without Dot.
- **Maps (M5):** MapLibre GL JS with OpenFreeMap tiles, loaded only on **Show map** or **Drop a pin**. No Mapbox.
- **AI:** none in scheduling, budgeting or state. The only AI feature in MVP is the optional Gemini dinner-ideas pilot (M9).
- **No invented live data:** an estimate is always labeled as one.
- **Secrets:** never in the repo, the client bundle or chat. The client gets only the Supabase URL and the publishable key.
- **Privacy:**
  - No children's details are collected (see the open question above).
  - A home’s address reaches only Crew members the Planner approved, and a place nobody has marked reaches no one ([*Places and homes*](plan-board.md#places-and-homes), PRD v0.86).
  - Minors' details, home addresses and their coordinates are redacted for Viewers and kept out of AI context.
  - Planner address-book data never reaches the shared roster, Viewers, analytics or AI.
  - Private tokens are stored as digests. The group link’s token is readable by its Planner (Dot, December 17, 2026).
  - Pilot events carry IDs and timestamps only.
- **Access:**
  - Row-level security on every table.
  - Attendees act only through token-checked database functions.
  - Viewers read only a redacted projection, tested at the database.
- **Accessibility:** text contrast of at least 4.5:1, a label on every input, and every animation inside `prefers-reduced-motion: no-preference`.

## Verify before you claim

The definition of done is plan section 7. Every bullet of a closed story needs a test whose name starts with the story ID. Report what you ran and what it showed.

```sh
npm ci
npm run check:design
npm test                     # unit tests (Vitest)
npm run typecheck
npm run build
npm run test:e2e             # Playwright; serves dist/, so build first
npm run test:db              # database checks against a local Supabase (npx supabase db start)
npm run test:db:local        # the same checks on a throwaway Postgres, no Docker
npm run test:e2e:cloud       # sign-in flows; needs Docker and `npx supabase@2.122.1 start` first
TZ=America/Los_Angeles npm test && TZ=Asia/Tokyo npm test   # for anything time-related
```

- **UI changes:** screenshot desktop and phone widths, and run `npm run check:design`. A change to the look needs Dot's approval.
- **CI:** runs unit tests, the build and e2e in the `build` job, the database checks in the `database` job, and the sign-in flows against a full local Supabase (auth and Mailpit) in the `cloud` job. A push to `main` deploys only after all three pass.

## Environment notes

- **Check `origin/main` before branching and before pushing.** Other sessions merge too. Bring main in with a rebase or a merge, never `git reset` onto it, which undoes what others merged. After merging PRs that touch the same lines, diff what each one added against `main` to catch dropped text.
- **GitHub's GraphQL API is blocked in some sandboxes,** so `gh pr create` and `gh pr list` fail. Use the REST API:
  - open a PR: `gh api repos/digidotbee/atlas/pulls --method POST --input body.json`, and PATCH to edit
  - list open PRs: `gh api 'repos/digidotbee/atlas/pulls?state=open'`
  - CI results: `gh api repos/digidotbee/atlas/commits/<sha>/check-runs`
- **Dot sometimes merges on GitHub directly.** Check a PR's state and `origin/main` before acting on it.
- **Some sandboxes can't delete remote branches.** Leave merged branches for Dot.
- **The Supabase CLI is pinned at 2.122.1**, in CI and locally (`npx supabase@2.122.1`).
- **Local Supabase ports are 243xx** (API 24321, database 24322, Mailpit 24324; `supabase/config.toml`), below Linux's ephemeral range (32768–60999), because CI's `supabase start` twice failed on a host port already in use (54322 on #104, 54324 on #123). A local `.env` that still points at 54321 needs the new port.
- **No Docker?** `npm run test:db:local` starts a throwaway Postgres. It runs as the `postgres` user if you're root, and finds the binaries through `pg_config` or `/usr/lib/postgresql/*/bin`.
- **If your sandbox can't reach the Supabase, Resend or Cloudflare APIs,** make hosted changes through a GitHub Actions workflow using secrets Dot enters, or ask Dot to make them in the dashboard.
- **Playwright pins a Chromium build.** If yours differs, keep an untracked `playwright.local.config.ts` that spreads `./playwright.config` and sets `use.launchOptions.executablePath`, and list it in `.git/info/exclude`.

## Known issues and trade-offs

- **M1 part 2 trade-offs:** cloud saves refuse an older version since PRD v0.76, and other devices pick up changes when the tab comes back into view or gets focus (Realtime arrives with the Crew in M2). Adult and child counts are saved in `planning_data` as the browser already kept them; no children's details are stored. The Supabase client is a separate 219 kB download (57 kB gzipped) fetched only by builds with Supabase settings. `supabase/config.toml`'s local `max_frequency` allows one code request per address a second; the hosted default is longer, so test there before the pilot. Pressing **Send a new code** too soon shows **Too many codes have been sent.**, and each new code cancels the last. The code field accepts 7 characters (to allow a space), so a 7th digit isn't caught before sending; a small follow-up can reject anything but 6 digits.

- **Proposed dates on autosave:** since #117, `write_venture` compares the proposed runs with the database under the Venture's row lock and calls `set_proposed_dates` only when they differ, so unchanged windows keep their identity (#113's check against what the tab last saved is gone).
- **Change the date (PRD v0.57):** if a failed save had in fact reached the database, the old date shown afterwards is sent back on the next save. **Not shared yet** clears on any successful share from this account, including **Invite your Crew**'s, and on opening **Email**, which can't tell whether the mail was sent. A Venture nobody was sent (never shared, no one joined) skips **Let your Crew know**; one shared only with **Copy invite** before M3 part 1 saved no card theme, so it counts as shared only once someone has joined.
- **#49 trade-off:** 9 PM to 6 PM on a single evening saves as a 21-hour Venture ending the next day. The "Ends … the next day." line under the times is the only safeguard. A cutoff would need a PRD decision.
- **Card picture caching:** each picture is cached per Cloudflare data center (Cache API), so a card can be drawn a few times; R2 storage would make it once worldwide if pictures pass about 60,000 a month.
- **Fixed-date RSVPs (M4 part 1):** the group link takes **Count me in** or **Can’t make it** on a fixed date until **RSVP by**. A date with no start time takes RSVPs until the end of its first day (PRD v0.64), but **Change the date** still stops at midnight as that day begins, so a start time can't be added that day.
- **CI still names the retired parity gate:** `deploy.yml` fetches full history for it and calls the uploaded screenshots `wildstrom-parity-screenshots`. Harmless; the Build lane owns workflows and can rename them.
- **Reduced motion:** the sync pulse and everything that expands respect it. The remaining transitions aren't all in line yet.
- **Unbuilt pieces:** `.icon-tile` is specified but not built, and the `Icon` component isn't used yet.
- **Wording.** The numbered planning tabs and Shape it have retired. Family profile remains separate. Historic data names and storage keys are retained for compatibility.
- **Geoapify:** its formal terms weren't read. Confirm them before M5 builds the geocoding fallback.
- **Decision kinds:** the plan now has `general`, `stay` and `eat` (`eat` shows **Find a table**, PRD v0.28). Paid links on activities would still need an activity kind.

## Keeping this file current

- **Update it in the same PR whenever status changes:** what merged, what's next, what's waiting on Dot, which decisions are open, and the test baseline. Change the *Last updated* line.
- **Keep it public-safe:** no secrets, tokens, contact details, costs, revenue figures, or business and naming discussions.
- **Keep it short:** every session loads this whole file. Link to the plan and the PRD instead of copying them. When a feature is live and nothing builds on its notes, move them to the [build history](archive/build-history.md); wording for Dot to revise goes in [its own list](claude-drafted-copy.md).
- **Before your context runs out:** when it's about 80% full, or as soon as you've had to summarize earlier work, update this file, and the PRD for any decision made, with what the next agent needs: changes, decisions and where you stopped. Pushing still needs Dot's approval.
