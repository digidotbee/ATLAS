# ORIVOIR handoff

**Last updated December 14, 2026.** The [Set a date calendar](#schedule-times-as-built) stays the same size when the Planner opens or removes times, in Storm and Daylight. M2 part 1 merged in [#90](https://github.com/digidotbee/ATLAS/pull/90). The [two-step wizard and proposed dates](#next-task-m2-crew-and-joining) are next for Build.

<details>
<summary>Earlier handoff notes</summary>

December 13, 2026. M2 part 1: a new account now meets the sign-up step, **What should we call you?**, for its name and an optional photo, before it returns (Dot's redesign of December 13) (the `profiles` table and a private photo bucket; Google's name and photo arrive as suggestions), and Settings' **Your account** shows and changes both; see *M2 part 1, as built*. **Apply its migration to `orivoir-staging` before merging** (*Waiting on Dot*). Earlier the same day: **Continue with Google** works on `orivoir.com` against `orivoir-staging`; what production still needs for it is in the plan's R1 gate. Earlier the same day: the schedule step's times now sit behind **Add times** with presets and half-hour lists (LAUNCH-02; see *Schedule times, as built*). Earlier the same day: the wizard becomes two steps for R1 (PRD v0.41): **Set the Scene → Schedule**, sign in, then **Launch Venture** opens the Plan Board led by **Invite your Crew**. The Crew and **Budget & Launch** steps go; **Max crew opt-ins** and fixed-date **RSVP by** move to the share panel, the headcount to **Add adults and children** on the board. The code still has four steps until M2 removes them. Earlier the same day: `orivoir.com` is live on Cloudflare with sign-in, using the hosted `orivoir-staging` project until production exists, so M1 is done (*M1 part 4, as built* and *Waiting on Dot*). Earlier, December 12: the log in or sign up screen is built as its own page (`/login`), with **Continue with Google** behind a build setting (PRD v0.40, from the mockup Dot approved); see *Log in or sign up screen, as built*. Before that, [Plan Board #83](https://github.com/digidotbee/ATLAS/pull/83) follows [#84](https://github.com/digidotbee/ATLAS/pull/84). The current PRD is v0.41. The board adds Food and **What to bring** ([BOARD-09](user-stories.md#board-09)), bringing the MVP to 51 stories. Google sign-in and the invitation flow are specified for M2. Shared Crew votes and claims still need M5.

December 12, 2026: Google sign-in joins R1 (PRD v0.40): the log in or sign up screen offers the email code, with **Continue with Google** under it, built in M2 with the screen and `profiles`. The invitation page offers them first, account first: **Continue with Google** and **Log in or sign up with email**, then **or just answer** and **Give [Planner] your name**, which replaces **Enter your name or log in**. Earlier the same day: M1 part 4 built: path routes (`/ventures/:id/budget`), old hash links redirected, and a Cloudflare deploy of `orivoir.com` that runs once Dot adds the account settings. Earlier the same day: M1 part 3 built: signed in, the Planner can import the Ventures saved in this browser (D9), and with account sign-in the Gist only receives copies. Earlier the same day: the Venture card’s waves are written up as reusable **lit waves** in design system §9 (geometry, tokens, light and drift from the approved C Waves art), for any view that needs them. Earlier the same day: the RSVP actions are back to **Count me in** and **Can’t make it**, and the invitation page’s layout is set: the ORIVOIR wordmark on top, the Venture card with **[Planner] invited you to** and drifting waves, and one boxed name field (PRD v0.38). Earlier the same day: the design system now says the fonts are self-hosted before R1 (D14); the Google Fonts link stays only until Lane 2 builds that. Earlier the same day: the invitation page follows the visitor’s light or dark setting, fixed-date launches keep **RSVP by**, and the RSVP actions are **I’m in for [dates]** and **Sadly, I have to miss this one.** (PRD v0.37). Earlier the same day: M1 part 2 merged (#76: email-code sign-in at launch, the draft kept through sign-in, and launched Ventures saved to and loaded from Supabase; browser-only when a build has no Supabase settings). December 11: the terms of service drafted (D14, `docs/legal/terms.md`). Earlier the same day: attendance after lock and changing a locked date decided (D6 and D7, PRD v0.36): one RSVP covers the whole Venture, and **Change the date** joins DATE-03, so MVP stays at 50 stories and M4 has no blocking decisions left. Earlier the same day: the privacy policy's open questions answered and its draft added (D14, PRD v0.35, CREW-14 **Delete account** in M4). Earlier the same day: how a Planner cancels a Venture decided (D22, PRD v0.34, CREW-13 in M4). Earlier the same day: the privacy policy's effective date is the day it's published to production, now a step in the plan's R1 gate checklist (D14). December 10: calendar reminders and Planner nudges decided (D21, PRD v0.33, CREW-11 and CREW-12 in M4). Earlier the same day: the Venture card’s long-content rule (PRD v0.32). December 4: the privacy policy and terms (D14) now gate the R1 pilot, not M3’s build. December 3: ORIVOIR sends no Crew invitations (PRD v0.30). Guests meet a Collaborators-only screen before adding ideas or side plans, and the Venture card’s picture is waves lit by its title and dates (PRD v0.31). WILDSTROM screen tables and parity coverage reconciled; v0.31 behavior preserved.

</details>

This page lets any agent or developer pick up the build where the last session stopped. It's public, like the rest of the repo, so it holds no secrets, contact details, costs or business matters. For those, ask Dot, the founder. **Update this file in the same PR whenever status changes** (see the last section).

## Start here

Read these in order before changing anything:

1. [`AGENTS.md`](../AGENTS.md): the repo's rules for agents.
2. This file: where things stand and what's next.
3. [`docs/prd.md`](prd.md): the living PRD (v0.41), canonical for product behavior.
4. [`docs/user-stories.md`](user-stories.md): acceptance criteria by stable ID (51 MVP stories, plus PAID-01–03 after MVP).
5. [`docs/implementation-plan.md`](implementation-plan.md): milestones M0–M9, story traceability, decisions D1–D22 with the *Decisions made* log, the Supabase data and access model (section 5), and the definition of done (section 7).
6. The guides: [`venture-launch.md`](venture-launch.md) (wizard and roles), [`crew-invitations.md`](crew-invitations.md) (sharing, joining, Date Lock-In and **RSVP by**, data contract), [`design-system.md`](design-system.md) (WILDSTROM), [`calendar-reminders.md`](calendar-reminders.md) (calendar feed and Planner nudges, D21).
7. [Plan Board](plan-board.md) covers the Planner flow, older Ventures, claims, privacy and integration tests.

**When sources disagree:**
- The PRD outranks the plan.
- The repo outranks any instructions from outside it.
- Point out the conflict to Dot instead of choosing for her.

## What ORIVOIR is

A calm, collaborative web app where a group plans a shared **Venture** of any size, from a three-hour dinner to a multi-week trip. A Planner launches it, the Crew answers before an **Opt in by** deadline or RSVPs to fixed dates, and the group plans the schedule, budget and map together. Dot decides; agents recommend.

## Where things stand

- **CI maintenance (#59):** screenshot uploads use `actions/upload-artifact@v7` (Node 24). `main`'s CI at `9d8356d` passed (unit tests, build, all 22 browser tests, database checks) and deployed.
- **Live today:** https://orivoir.com on Cloudflare (December 12, 2026), with email-code sign-in against `orivoir-staging` (December 13). https://digidotbee.github.io/ATLAS/ on GitHub Pages stays browser-only, with path routes from part 4 (old hash links redirect).
  - Ventures save to `localStorage` (`atlas:data:v1`), with optional private GitHub Gist sync and a JSON backup.
  - The Supabase schema is in the repo. `orivoir-staging` has it, applied by hand in the SQL Editor (December 12); `orivoir-dev` has no migration and isn't used by any site.
- **WILDSTROM (#56–#58, merged and deployed):**
  - #56: the home landscape is a reusable, theme-responsive inline SVG.
  - #57: Dot approved Meadow for Daylight, compact Fraunces 14/300 Venture cards, a static Horizon Edge on the Next Venture, and planning amber for scheduling method selection (PRD v0.29).
  - #58: the CSS architecture. `src/wildstrom/tokens.json` holds every token value, `npm run sync:design` generates `tokens.generated.css`, and `src/theme.css` imports the ordered modules in `src/wildstrom/`. `src/styles.css` is gone. A developer-only showcase is at `/wildstrom.html`. CI runs `npm run check:design` and a parity test comparing compiled CSS on the same current React DOM for the [listed routes and states](design-system.md#what-the-parity-gate-verifies), in four theme modes at 390px and 1280px. The test deliberately blocks Google Fonts; actual-font visual inspection remains unconfirmed. Production's header and phone-navigation blur were kept, by Dot's decision.
  - No behavior changes and no new dependencies.
- **M0, done:** LAUNCH-01 and BUDGET-01.
- **Built in the browser so far:**
  - the four-step wizard (PRD v0.41 makes it two steps; M2 removes Crew and **Budget & Launch**)
  - the Venture time zone (D10, #43, #47, #48)
  - single evenings that run past midnight (#49)
  - **On this branch**, both schedule modes open one Plan Board. **+ Add to the Venture** supports direct locks and optional questions. Food includes potlucks. **What to bring** is one list across all days. **Edit Venture** replaces the settings form. **Print one-sheet** is in the actions menu.
- **D5 decided (#53, PRD v0.27):** the Crew answers on calendars of the Planner's proposed dates, with a red X on days that aren't proposed. They can tap single days, a range, or **Available every day** and then the days they can't make. The calendar answer (CREW-06) moved from M4 to M2; M4 ranks stretches of the Planner's length. Plan D5, M2 and M4 have the details.
- **D4 decided (PRD v0.30):** ORIVOIR sends no Crew invitations, neither texts nor emails. **Invite your Crew** opens the Planner’s share menu with the group link, and apps that show previews show the Venture card, drawn in the Planner’s theme and date format. Locked and fixed dates get an **RSVP by** deadline, **Max crew opt-ins** is required, and Viewers are invited with a shared follow link (**Invite to follow**). Invitees can **log in** on the invitation; they're listed first for the Planner, and becoming a Collaborator takes the Planner's approval of their request (CREW-03, M5). **+ Add an idea** shows for everyone but Viewers; anyone who isn't a Collaborator sees **Only Collaborators can add ideas.** before writing anything, and **Start a side plan** works the same way (FLOW-03, PRD v0.31). The Venture card’s picture is layered waves lit by the title and dates, with no sun, and no shape touches its text (CREW-07, design system section 9). Long titles use at most two lines, one when the dates need the room, and at most two date ranges show, with **+N more** for the rest (PRD v0.32). M3 is now *Sharing and the Venture card*, CREW-08 moved to M4, and Resend sends only sign-in codes in R1. Plan D4, M2–M4 and the *Decisions made* log have the details.
- **D21 decided (PRD v0.33):** reminders come from each person’s own calendar app, never from ORIVOIR. The invitation offers **Subscribe** or **Add to calendar** before anyone answers, and the Planner gets calendar check-ins and a **Send a reminder** card that opens the share menu with fixed messages. Built in M4 as CREW-11 and CREW-12; alarm and update behavior per calendar app is unconfirmed until real-device tests ([guide](calendar-reminders.md)).
- **D22 decided (PRD v0.34):** only the Planner can cancel a launched Venture, after **Cancel this Venture?**, and it’s final. Child Ventures are cancelled with it, **Let your Crew know** opens with fixed messages, links show **[Title] was cancelled.** without the plan, and the calendar feed marks the events cancelled. Stored as `cancelled_at`, not a new status. Built in M4 as CREW-13.
- **D6 and D7 decided (PRD v0.36):** one RSVP covers the whole Venture; responders can’t choose part of it (**Count me in for some days** is in the PRD *Icebox*). The Planner can **Change the date** until the Venture starts: memberships and availability stay, every RSVP resets with a new **RSVP by**, and **Let your Crew know** shares it. Built in M4 (DATE-03, DATE-04); no new story.
- **M1, Foundation, done (December 13).** Goal: a signed-in Planner can launch and reopen Ventures from the cloud on any device, on the new domain. It's split into four pull requests:
  1. **Merged (#51):** `supabase/` with the `ventures` and `candidate_windows` migration, row-level security, 36 database checks, and a CI `database` job.
  2. **Merged (#76):** email-code sign-in and Ventures saved to and loaded from Supabase. See *M1 part 2, as built* below.
  3. **Merged (#81):** the browser import offer (D9), and Gist sync made export-only. See *M1 part 3, as built* below.
  4. **Merged (#82):** the Cloudflare host (D1), with path routes and redirects from the old hash links. See *M1 part 4, as built* below. With `orivoir.com` live and wired to `orivoir-staging`, **M1 is done**.
- **M2, Crew and joining, in progress,** in five pull requests: (1) profiles and **Finish signing up** (this PR); (2) the two-step wizard and proposed dates (LAUNCH-03, PRD v0.41); (3) memberships, the atomic join and the group link (CREW-04); (4) the invitation page, account first (CREW-01, CREW-02, CREW-06); (5) **Who** and **Review dates** (CREW-05, CREW-09).
- **Pull requests.** The log in or sign up screen merged as #85, PRD v0.41 as #87 and the schedule times as #88. M2 part 1 (this PR) follows #88. Check [open PRs](https://github.com/digidotbee/ATLAS/pulls) and fetch `origin` before branching.
- **Test baseline with the compact calendar.** 204 unit tests in 25 files and 56 browser checks, including 6 calendar sizing checks, 15 route cases, 8 WILDSTROM parity checks and 2 stylesheet scope checks. CI also runs 4 local Supabase flows and 54 database checks. Check the PR for the result of each job.

## Active lanes

Several Claude sessions can work at once, one per lane. Each lane has its own chat, its own branch prefix and its own PRs. Sessions can't see each other's chats, so they coordinate only through `main`, open PRs and this section.

| Lane | Owns | Branch prefix | Works on now | Leaves alone |
| --- | --- | --- | --- | --- |
| **1 · Build** | The milestone chain, in order: M1, then M2's five parts | `feat/` | M2 part 1, profiles and **Finish signing up** (this PR); then part 2, the two-step wizard and proposed dates | Restyling existing screens, `src/wildstrom/tokens.json`, and open-decision drafts. New screens, such as sign-in, may add rules to the owning `src/wildstrom/` module using existing tokens; a new token goes through Lane 2. |
| **2 · Design and quality** | WILDSTROM, accessibility and visual polish that changes no behavior | `design/`, `refactor/` | Compact [Schedule calendar](#schedule-times-as-built) complete in both themes. Email documentation reconciliation complete. R1 email scope is sign-in codes only (D3/D4). Actual-font inspection remains open. Self-hosting the three fonts before R1 (D14) is queued; the design system records it. Reduced-motion cleanup and `.icon-tile` remain queued (*Known issues*). | `src/state/`, `src/storage/`, `supabase/`, `package.json`, CI workflows |
| **3 · Decisions and docs** | Docs-only drafts of open decisions, with a recommendation for each | `docs/` | D13 (M9), the D14 drafts, and the open paid-link rule refinements | All code |
| **Plan Board · approved parallel work** | Board UI, store, tests and related guides | `feat/plan-board-food-gear` | Planner increment reconciled with #81, #82 and #84. [BOARD-09](user-stories.md#board-09) and shared M5 acceptance remain open. | Migrations, dependencies, workflows, hosted setup and the Build lane’s next milestone |

The rules every lane follows are in [`AGENTS.md`](../AGENTS.md#working-in-lanes).

## Plan Board increment

- **What works.** The Planner can complete an itinerary without opening a vote, or create a question and try ideas and support privately. The [board guide](plan-board.md) covers direct locks, the Food prompts, gear, packing, edits, print and legacy links. There is no demo actor switch in the app.
- **Saving.** Selected options drive itinerary, print and costs. The account path uses existing Planner-only `planning_data`. Import resets both brief visibility flags to private. Packed checks stay on this device. No schema change.
- **What remains.** Keep M2 next. Verify membership and guest access before connecting real votes or claims. M5 must protect concurrent claims and release them on removal. Check Viewer redaction at M7. Plan comparisons, child Ventures, provider search and the full shared budget remain scheduled separately. Include supply data and device-only packing in the D14 privacy review before sharing is enabled.
- **Decisions.** See the [PRD](prd.md#plan-board), [acceptance criteria](user-stories.md#board-01) and [decision log](implementation-plan.md#decisions-made). Planning headcount, claimed units, votes and the [R1 spots metric](prd.md#pilot-targets) are independent.

## M1 part 2, as built

- **Client:** `@supabase/supabase-js`, loaded only when a build has `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (`src/cloud/config.ts`). A build without them, like today's GitHub Pages site, stays browser-only. The legacy anon key and secret keys are refused.
- **Sign-in** (`src/ui/SignIn.tsx`): **Log in or sign up** with an email 6-digit code, at **Launch Venture** when signed out and in Settings. The wizard saves its draft (`atlas:draft:v1`) before the code is sent and restores it on reload; signing in launches and shares nothing. The code email is `supabase/templates/sign-in-code.html`, used for both the confirmation (first sign-in) and magic link (returning) templates.
- **Saving and loading** (`src/cloud/ventures.ts`, `src/cloud/repo.ts`, `src/state/store.tsx`): a launched Venture is a `ventures` row with `launched_at` set at launch. Its columns hold the title, place, time zone, schedule, budget entry, basis, currency, cushion and headcount; the other board fields live in `planning_data`. The schedule and Date Decision columns mirror the browser's date options and availability, which stay in `planning_data` until M2. The group target is read from `group_budget`. Edits save after a short pause; a failed save stays on screen with **Try again**. A retried launch returns the same Venture (the row ID is the browser's Venture ID).
- **Local Ventures** stay in the browser until part 3 imports them. Signed in, the account's Ventures are listed first.
- **Hosted projects are not wired yet.** Nothing in #76 touches `orivoir-dev` or `orivoir-staging`; see *Waiting on Dot*.

## M1 part 3, as built

- **The offer** (`src/ui/ImportOffer.tsx`): signed in, with Ventures saved only in this browser, Home shows **Bring your Ventures into your account?** with their names, **Import N Ventures** and **Not now**. **Not now** is remembered per account in this browser (`atlas:import-offer:v1`, account IDs only); Settings always shows the offer while there's something to import. Nothing is imported or shared without the tap.
- **The import** (`importRow` in `src/cloud/ventures.ts`, `importVentures` in `src/cloud/repo.ts`): each Venture becomes a new launched row with a server-made ID, the browser ID in `legacy_local_id`, and its Shape it answers as a draft brief (`brief_shared` false; purpose to the feel line, avoid to the avoid line, notes and the pace, bases, lodging, transport, must-do, food and season answers as labeled lines in the notes). The kids answer and any saved ages are dropped first. The upsert ignores a `(planner_id, legacy_local_id)` already held, so a second import, from another tab or a restored Gist copy, changes nothing.
- **The browser copy** is removed only for Ventures the account confirms it holds after the import; a failed import removes nothing. A browser copy whose ID matches an account Venture (a restored backup) shows once and isn't offered.
- **Gist export-only** (`src/state/store.tsx`): in a build with account sign-in, the Gist gets a copy of everything this browser can open after each change and is never read; connecting overwrites an existing ORIVOIR Gist (GitHub keeps its revisions). Settings calls it **Copy to a GitHub Gist** and says to restore through **Restore from backup**. Browser-only builds, like today's GitHub Pages site, keep two-way sync until part 4 moves the host; removal follows R1 (D9).
- **Why a new row ID:** the browser ID can't be trusted to be unused by another account, and part 2's launches already own their IDs. Old `#/trip/<browser-id>` links to an imported Venture therefore don't open it; open it from Home.

## M1 part 4, as built

- **Path routes** (`src/ui/router.ts`): `/`, `/new`, `/ventures` (All Ventures), `/profile`, `/settings`, `/ventures/:id/:tab` and `/ventures/:id/print`, under the build's base. Opening an old hash link (`#/trip/:id/budget`, `#/all` and the rest) replaces it with its path. Links inside the app change the route without reloading. `e2e/routes.spec.ts` checks every old link and every path on a fresh load.
- **Base:** `vite.config.ts` reads `ORIVOIR_BASE` (default `/`). The GitHub Pages build uses `/ATLAS/` and copies `index.html` to `404.html` so deep links open there; the router matches Pages paths without case.
- **Cloudflare** (`wrangler.jsonc`): static assets from `dist/` with single-page fallback, on the custom domain `orivoir.com`, with no Worker script until M3's invite previews ([docs](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)). CI's `cloudflare` job deploys after `build`, `database` and `cloud` pass, and is skipped until the account variable exists.
- **Supabase for `orivoir.com`:** whichever project the `ORIVOIR_SUPABASE_URL` and `ORIVOIR_SUPABASE_PUBLISHABLE_KEY` repository variables name; empty means browser-only. Use a project only after its migrations and code template are in place.
- **Browser storage is per site.** Ventures saved at `digidotbee.github.io` don't appear at `orivoir.com`. Dot doesn't need to move hers (December 12).
- **GitHub Pages stays** for now; a follow-up can replace it with a redirect to `orivoir.com`.

## Log in or sign up screen, as built

- **Its own page** (`src/ui/SignIn.tsx`, route `/login?next=<path>` in `src/ui/router.ts`): the wordmark, one column and the lit waves at the foot, without the app's header and navigation. It replaces M1 part 2's card under **Launch Venture** and in Settings. `next` is only ever an app page (`safeNext`); anything else returns Home.
- **Entry points:** **Launch Venture** while signed out saves the draft, then opens `/login?next=/new`; Settings' **Your account** card links to `/login?next=/settings`. The invitation and the Collaborators-only screen join in M2. **Back to your draft**, **Back to Settings** or **Go back** returns without signing in; signing in returns too, and the wizard says once that the person is signed in (`atlas:signed-in-note:v1` in session storage). Someone already signed in goes straight back.
- **Steps:** email, then **Check your email** with the code, a wrong code shown at the field, **Send a new code** and **Change email**. A new account then meets the sign-up step, **What should we call you?** (*M2 part 1, as built*).
- **Continue with Google** shows only when the build has `VITE_GOOGLE_SIGN_IN=on` (CI reads the `ORIVOIR_GOOGLE_SIGN_IN` repository variable). It sends the person to Google through Supabase and back to `/login?next=…`, where the client exchanges the code (PKCE, `detectSessionInUrl`), then on to `next`. Works on `orivoir.com` against `orivoir-staging` with a real Google client (Dot, December 13, 2026); the button is a placeholder for Google's official button and logo.
- **Styles:** `src/wildstrom/sign-in.css` and the reusable `LitWaves` component (`src/ui/LitWaves.tsx`, `src/wildstrom/lit-waves.css`), existing tokens only.

## Schedule times, as built

- **[Set a date](user-stories.md#launch-02)** uses the same centered column in Storm and Daylight. The calendar is at most 390px wide with 48px desktop days. Opening or removing **Add times** keeps the month steady. The [visual reference](design-system.md#what-the-parity-gate-verifies) covers the Schedule step only.
- **`src/ui/TimeRangePicker.tsx`** replaces the two typed time fields under **Set a date**. Collapsed by default as **Add times**; opening fills in 10:00 AM to 8:00 PM. Presets **Morning** (9–12), **Afternoon** (12–5), **Evening** (6–10) and **All day** (10–8) set both times; **Start time** and **End time** are half-hour lists with **No start time** and **No end time**. **Remove times** clears both. A saved time off the half hour (an older draft) stays selectable. An end before the start still means the next day.
- **A start moved to or past a same-day end** moves the end to an hour after it, so an evening doesn't quietly turn overnight; an end already past midnight stays.
- **Styles:** `src/wildstrom/time-range.css`, scoped under `.time-range`; the parity gate loads it in both passes (design system, *What the parity gate verifies*).
- **Not changed:** **Edit Venture**'s time fields on the board still use typed time inputs.

## M2 part 1, as built

- **`profiles`** (`supabase/migrations/20261212210000_m2_profiles.sql`): one row per account (`id` is the account), `display_name` of 1 to 60 characters once trimmed, and `photo_path`, which can only point into the account's own folder. Only the account reads, creates or changes its profile; nobody deletes one directly (CREW-14's **Delete account** removes it through the cascade). Crews read names and photos once memberships exist (part 3).
- **Photos** live in the private Storage bucket `profile-photos`, at `<account id>/<random>.jpg`, at most 256 KB and JPEG only, read through signed addresses that last an hour. The browser crops every photo to a 256-pixel square and re-encodes it as JPEG first (`src/ui/photo.ts`), which also drops the camera's location data. Replacing or removing a photo removes the old file; if that removal fails, the file stays, private to its owner.
- **The sign-up step** (`src/ui/AccountProfileForm.tsx`, shown by `SignIn.tsx`), as Dot redesigned it on December 13: after the code or Google, an account with no profile meets **What should we call you?** in Fraunces 300 (Dot's exception to the sign-in screens' DM Sans), a 96px avatar preview whose initial follows the name (with no name or photo yet, it shows a wave gradient in the lit waves' landscape colors, never a letter; Dot, December 14), with a camera badge, and **Add a photo (optional)** as one button; **Display name** (Dot's label) with the guidance under it, **Your Crew sees your name and any photo you add. If you plan a Venture, your first name also appears in invitation previews and shared calendars.** (true to the PRD's Venture card and D21 feeds); then one primary that matches where the person started: **Save and continue** from Settings, **Return to my Venture** from the draft, **Return to invitation** from an invitation (part 4; untested until then), **Continue** elsewhere; and a quiet **Use another account**, which signs out on this device and returns to the email step with the same `next`, keeping the draft. The account just made stays, nameless, until **Delete account** (CREW-14) exists. An account that has a name returns straight to `next`. With Google, the name and photo are filled in as suggestions (`toUser` in `src/cloud/repo.ts` reads them from the Google identity's metadata); the photo is fetched once, re-encoded and uploaded only if the person continues with it. Whether Google's photo addresses allow that fetch from `orivoir.com` is unconfirmed until someone signs up with Google there after this merges; if not, the step simply shows no photo.
- **Your account** in Settings shows the name and photo with **Change name or photo** (the same **Display name** field and guidance, with **Save** and **Cancel**) (or **Add your name and photo** for an account that skipped the step).
- **Tests:** `src/ui/AccountProfileForm.test.tsx`, `src/cloud/repo.test.ts`, `supabase/tests/sql/m2_profiles.sql` (18 checks), and a `cloud` flow that uploads a photo to the local Supabase, reads it back at 256 × 256 through a signed address, and confirms its public address serves nothing.

## Next task: M2, Crew and joining

M1 is done, so M2 per the plan. Part 1 adds the name and photo step with `profiles` (*M2 part 1, as built*); part 2 makes the wizard two steps and builds the proposed dates; part 4 adds the invitation's account-first choices (PRD v0.40). The wizard becomes two steps (PRD v0.41: no Crew step to build; the board's group link asks for **Max crew opt-ins** first). Before building the availability calendar, show Dot how a tap starts a range (plan M2).

## Waiting on Dot

These happen outside the repo. Agents never ask for keys in chat: Dot enters secrets in GitHub, Supabase or Cloudflare herself.

**Done:** `orivoir.com`'s nameservers moved to Cloudflare (Dot, November 26, 2026). Resend's DNS records and M1 part 4 no longer wait on DNS.

**Done:** Resend (D3) for `orivoir-dev` (Dot, December 5, 2026). The sending domain `mail.orivoir.com` is verified in Resend (US East; open and click tracking off), with its DKIM, SPF, MX and return-path records in Cloudflare, all **DNS only**. `orivoir.com` already had a DMARC record. `orivoir-dev` sends auth email through Resend's Supabase integration as **ORIVOIR <greetings@mail.orivoir.com>**; a test invitation reached a Gmail inbox. Free plan: 100 emails a day, 3,000 a month, shared by every project ([pricing](https://resend.com/pricing)).

**Fixed (Dot, December 12, 2026):** `orivoir-staging` email. Earlier notes: its SMTP settings were entered by hand (`smtp.resend.com`, port 465, user `resend`, a sending-only key), but test invitations fail with *Error sending invite email* and nothing reaches Resend's logs, so the login is refused before Resend (December 10, during a Supabase maintenance notice). Nothing needs it until M1 part 2's hosted end-to-end runs. Next try: retry, then port 587, then Resend's Supabase integration for staging. Production gets the same setup when it's created.

**Done:** two free Supabase projects, `orivoir-dev` and `orivoir-staging`, in a Free organization, with two-factor sign-in on Dot's Supabase account (Dot, December 2026). M1 part 2 is built and tested against a local Supabase only. To try it on `orivoir-dev`, Dot does these in the Supabase dashboard (no keys in chat):
   - **Authentication → Emails:** paste the body of `supabase/templates/sign-in-code.html` into both **Magic link** and **Confirm signup**, with the subject “Your ORIVOIR code”, so emails carry the 6-digit code instead of a link.
   - **Migrations:** apply `supabase/migrations/` to the project. From M2 part 1 they also create the private `profile-photos` Storage bucket and its policies. The agent can add a GitHub Actions workflow for this once Dot adds the project's access token and database password as GitHub secrets.
   - Which build points at which project: `orivoir.com` uses the project named in the `ORIVOIR_SUPABASE_*` repository variables (*M1 part 4, as built*); GitHub Pages stays browser-only.

**Done:** Continue with Google on `orivoir.com`, against `orivoir-staging` (Dot, December 13, 2026). Google Cloud project `ORIVOIR` (billing disabled, so the Google Cloud free trial ending on March 14, 2027 can't stop it) has a Web application client with `https://orivoir.com` as its JavaScript origin and staging's callback as its redirect URI. Staging has the Google provider and the `https://orivoir.com/login*` redirect URL, and the repository variable `ORIVOIR_GOOGLE_SIGN_IN` is `on`. The app is in Google's **Testing** mode, so only its listed test users can sign in. What production still needs is in the plan's [R1 gate](implementation-plan.md#m4--date-decision-and-lock-in).

**Done:** `orivoir.com` on Cloudflare (Dot, December 12, 2026). The `CLOUDFLARE_API_TOKEN` secret comes from the **Edit Cloudflare Workers** template, narrowed to the `orivoir.com` zone, with no DNS permissions; it expires in December 2027, and deploys fail until it's replaced. It attached the custom domain itself. Two leftover registrar parking **A** records on the bare domain had to be deleted first, because a custom domain can't attach over them. The Email Routing records were untouched and `privacy@` still delivers. `www.orivoir.com` isn't served yet; a redirect is a small follow-up. Never proxy the Resend records, which stay **DNS only**.

**Before M2 part 1 merges:** in `orivoir-staging`'s SQL Editor, run `supabase/migrations/20261212210000_m2_profiles.sql` (it adds the `profiles` table and the `profile-photos` bucket and changes nothing that exists). Merging deploys `orivoir.com`, and without the table every sign-in stops at an error on the name step.

**Done:** sign-in on `orivoir.com` uses `orivoir-staging` until production exists (Dot, December 13, 2026). The `ORIVOIR_SUPABASE_URL` (the project's base URL, ending in `.supabase.co`, with no `/rest/v1/`) and `ORIVOIR_SUPABASE_PUBLISHABLE_KEY` repository variables name it. In `orivoir-staging`: the migration was pasted into the SQL Editor, the code template is in **Magic link** and **Confirm signup**, **Email OTP Length** is 6 (it was 7, which sent codes the app's field can't take), and **Site URL** is `https://orivoir.com`. Because the migration was applied by hand, a CLI migration workflow must first run `supabase migration repair --status applied 20261124053000` against it. Accounts and Ventures made on staging won't move to production. Switching to production later means the same project steps on `orivoir-prod`, then replacing the two variables and running **Test & deploy** with **Run workflow**.

1. **Before the first real invitation, create production on Pro (D2).** A Free account can have only two active projects, which dev and staging use, so `orivoir-prod` goes in a separate organization on the Pro plan, in the same region. Pro's $10 compute credit covers one Micro project, so the bill stays about $25 a month ([pricing](https://supabase.com/pricing), [billing](https://supabase.com/docs/guides/platform/billing-on-supabase)). Keep the spend cap on.
2. **The registered business for D14**, which is in progress. Its legal name is settled. The privacy policy is drafted in [`legal/privacy.md`](legal/privacy.md) (December 11); the terms are drafted in [`legal/terms.md`](legal/terms.md). Before publishing: the Supabase production region, what **Delete account** removes in final wording, self-hosted fonts (Lane 2), and whether pilot events are deleted when the pilot ends. They gate the R1 pilot, not M3’s build (December 4). The policy's effective date is the day it's published to production, a step in the plan's M4 [R1 gate](implementation-plan.md#m4--date-decision-and-lock-in) (December 11). Texting registration is no longer needed (D4, December 3).

## Open decisions

Plan section 4 has each recommendation. Record Dot's choice in the *Decisions made* log, and update the PRD, stories and guides in the same PR.

| Decision | Blocks |
| --- | --- |
| D13 · Gemini pilot scope and key storage | M9 |
| D14 · privacy policy and terms drafted (`docs/legal/`); not yet published | the R1 pilot (M3 is built without them) |
| D15 · instrumentation for the [55% filled-spots target](prd.md#pilot-targets) | the R1 pilot |
| D16 · order after R1 | M5 onward |
| D17–D20 · paid links (dining, lodging and activities; **Find a table** and the funnel D17 reads added in PRD v0.28) | after MVP |

**Open from PRD v0.30:** where **Past Crew** sits beside **Invite your Crew**, before M8. (The invitation page’s theme and **RSVP by** on fixed dates were decided in PRD v0.37.)

**Before M2 builds the availability calendar,** show Dot how a tap starts a range instead of picking one day (plan M2).

**Open product question:** should ORIVOIR collect children's ages for planning and headcount? No story asks for them, and the app deletes saved ages on load (#37). Collecting them would need a PRD decision, a story and a code change.

## Rules that never bend

`AGENTS.md`, the PRD and the plan are the sources; this is a summary.

- **Approval:** see [`AGENTS.md`](../AGENTS.md#approval). Nothing leaves your workspace without Dot's explicit word.
- **Docs move with decisions:**
  - A changed decision updates the PRD (with a dated revision-history row), the affected stories, the guides, the plan's traceability and the *Decisions made* log, all in the same PR.
  - A UI change updates the owning WILDSTROM module and `docs/design-system.md` together (and the canonical token map plus generated CSS if values change) and adds a design-system change-log line.
- **Small PRs:** each one cites its story IDs, leaves `main` deployable, and passes CI before it merges.
- **Vocabulary:**
  - Say **Venture**, never "trip" or "event", in UI copy and new code.
  - Legacy names stay: `TripView.tsx`, `NewTrip.tsx`, the `atlas:` storage keys and the package name. Renaming the storage keys would strand saved Ventures.
  - There are four MVP roles: **Planner**, **Collaborator**, **Attendee** and **Viewer**.
  - Use the PRD's bold UI strings word for word.
- **Style:** hand-written WILDSTROM CSS (the ordered `src/theme.css` entry point and `src/wildstrom/` modules), with Storm (dark, the default) and Daylight themes and a gold accent in Storm. No Tailwind or other CSS framework, and no accent changes without Dot.
- **Maps (M5):** MapLibre GL JS with OpenFreeMap tiles, loaded only on **Show map** or **Drop a pin**. No Mapbox.
- **AI:** none in scheduling, budgeting or state. The only AI feature in MVP is the optional Gemini dinner-ideas pilot (M9).
- **No invented live data:** an estimate is always labeled as one.
- **Secrets:** never in the repo, the client bundle or chat. The client gets only the Supabase URL and the publishable key.
- **Privacy:**
  - No children's details are collected (see the open question above).
  - Minors' details, home addresses and their coordinates are redacted for Viewers and kept out of AI context.
  - Planner address-book data never reaches the shared roster, Viewers, analytics or AI.
  - Tokens are stored as digests.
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

- **UI changes:** screenshot both themes at desktop and phone widths, and run `npm run check:design`. CI's WILDSTROM parity test must pass; a change meant to alter the look needs Dot's approval and a new baseline.
- **CI:** runs unit tests, the build and e2e in the `build` job, the database checks in the `database` job, and the sign-in flows against a full local Supabase (auth and Mailpit) in the `cloud` job. A push to `main` deploys only after all three pass.

## Environment notes

- **Check `origin/main` before branching and before pushing.** Other sessions merge too. After merging PRs that touch the same lines, diff what each one added against `main` to catch dropped text.
- **GitHub's GraphQL API is blocked in some sandboxes,** so `gh pr create` and `gh pr list` fail. Use the REST API:
  - open a PR: `gh api repos/digidotbee/atlas/pulls --method POST --input body.json`, and PATCH to edit
  - list open PRs: `gh api 'repos/digidotbee/atlas/pulls?state=open'`
  - CI results: `gh api repos/digidotbee/atlas/commits/<sha>/check-runs`
- **Dot sometimes merges on GitHub herself.** Check a PR's state and `origin/main` before acting on it.
- **Some sandboxes can't delete remote branches.** Leave merged branches for Dot.
- **The Supabase CLI is pinned at 2.122.1**, in CI and locally (`npx supabase@2.122.1`).
- **No Docker?** `npm run test:db:local` starts a throwaway Postgres. It runs as the `postgres` user if you're root, and finds the binaries through `pg_config` or `/usr/lib/postgresql/*/bin`.
- **If your sandbox can't reach the Supabase, Resend or Cloudflare APIs,** make hosted changes through a GitHub Actions workflow using secrets Dot enters, or ask her to make them in the dashboard.
- **Playwright pins a Chromium build.** If yours differs, keep an untracked `playwright.local.config.ts` that spreads `./playwright.config` and sets `use.launchOptions.executablePath`, and list it in `.git/info/exclude`.
- **Some sandboxes block Google Fonts,** so screenshots there use fallback fonts.

## Known issues and trade-offs

- **M1 part 2 trade-offs:** cloud saves are last-write-wins per Venture, and other devices pick up changes when the tab comes back into view (Realtime arrives with the Crew in M2). Adult and child counts are saved in `planning_data` as the browser already kept them; no children's details are stored. The Supabase client is a separate 219 kB download (57 kB gzipped) fetched only by builds with Supabase settings. `supabase/config.toml`'s local `max_frequency` allows one code request per address a second; the hosted default is longer, so test there before the pilot. Pressing **Send a new code** too soon shows **Too many codes have been sent.**, and each new code cancels the last. The code field accepts 7 characters (to allow a space), so a 7th digit isn't caught before sending; a small follow-up can reject anything but 6 digits.

- **#49 trade-off:** 9 PM to 6 PM on a single evening saves as a 21-hour Venture ending the next day. The "Ends … the next day." line under the times is the only safeguard. A cutoff would need a PRD decision.
- **Reduced motion:** `.budget-pill` and the sync pulse respect it. Bring the remaining transitions in line in M2.
- **Unbuilt pieces:** `.icon-tile` is specified but not built, and the `Icon` component isn't used yet.
- **Wording.** The numbered planning tabs and Shape it have retired. Family profile remains separate. Historic data names and storage keys are retained for compatibility.
- **Geoapify:** its formal terms weren't read. Confirm them before M5 builds the geocoding fallback.
- **Decision kinds:** the plan now has `general`, `stay` and `eat` (`eat` shows **Find a table**, PRD v0.28). Paid links on activities would still need an activity kind.
- **Claude-drafted copy:** **Copy invite**, **More apps**, **Not shared yet**, **Shared**, **Share again**, **Invite to follow**, **[Name] wants to be a Collaborator**, **Approve**, **Not now** and **You’re a Collaborator now.** (PRD v0.30), **Only Collaborators can start side plans.** and the exact wording of **Only Collaborators can add ideas.** (PRD v0.31), **+N more** on the Venture card (PRD v0.32), **Get a reminder before [Opt in by]**, **Check in with your Crew**, **Send a reminder**, **Let your Crew know** and the nudge card’s messages (PRD v0.33), **Cancel Venture**, **Cancel this Venture?**, **Keep it**, **[Title] was cancelled.**, **[Side plan] was cancelled because [Venture] was.**, **Cancelled** and the cancel messages (PRD v0.34), **Change the date** and the date-change message (PRD v0.36), **[Planner] invited you to** on the page’s card (PRD v0.38), the early-lock departure message (**This Venture has departed.**), **Don't invite me from this person again**, the M1 part 3 import copy (**Bring your Ventures into your account?**, **Import N Ventures**, **Not now** there, **You can import later from Settings.**, the result lines, **Copy to a GitHub Gist**, **Copy now** and **Connect Gist**), **Add adults and children**, **Log in** on the homepage and the share panel’s **Share** (PRD v0.41), the schedule times (**Add times**, **Times**, **Remove times**, **Morning**, **Afternoon**, **Evening**, **All day**, **No start time**, **No end time**), the sign-in copy (**Email me a code**, **6-digit code**, **Log in**, **Check your email**, **Send a new code**, **Change email**, the wrong-code line, **Back to your draft**, **Back to Settings**, **Go back** and the box lines on the log in screen, **Your account**, **Sign out**, the code email and the signed-in note at launch; **Log in or sign up** is the PRD's), and **Log in or sign up with email** and **or just answer** on the invitation (PRD v0.40; **Give [Planner] your name** is Dot’s), the M2 part 1 profile copy (**What should we call you?**, **Display name**, **Save and continue**, **Return to my Venture**, **Return to invitation**, **Use another account** and the guidance line come from Dot's December 13 brief; **Add a photo (optional)**, **Change photo**, **Remove photo**, **Continue**, **Change name or photo**, **Add your name and photo**, **Signing you in…** and the photo and name errors are Claude's), the D5 stretch summaries (**4 for all 3 days · 1 for Saturday only**, **N for part**) are Claude's wording, merged without changes. So is D5's 92-day limit on a proposal. Dot may revise them.

## Keeping this file current

- **Update it in the same PR whenever status changes:** what merged, what's next, what's waiting on Dot, which decisions are open, and the test baseline. Change the *Last updated* line.
- **Keep it public-safe:** no secrets, tokens, contact details, costs, revenue figures, or business and naming discussions.
- **Keep it short:** link to the plan and the PRD instead of copying them.
- **Before your context runs out:** when it's about 80% full, or as soon as you've had to summarize earlier work, update this file, and the PRD for any decision made, with what the next agent needs: changes, decisions and where you stopped. Pushing still needs Dot's approval.
