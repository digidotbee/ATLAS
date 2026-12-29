# ifcancan handoff

**Last updated December 29, 2026.** M2 is complete: part 5, [**Who** and **Review dates**](#m2-part-5-as-built), merged in [#99](https://github.com/digidotbee/ATLAS/pull/99). M3, Sharing and the Venture card, is under way: part 1, [**Invite your Crew** and the share menu](#m3-part-1-as-built), merged in [#100](https://github.com/digidotbee/ATLAS/pull/100); part 2, [the Venture card](#m3-part-2-as-built), merged in [#101](https://github.com/digidotbee/ATLAS/pull/101); part 3, [link previews and the card picture](#m3-part-3-as-built), merged in [#102](https://github.com/digidotbee/ATLAS/pull/102); M3's real-phone checks are under way, and the first one shortened group links and the shared message ([*Shorter group links*](#shorter-group-links-and-message-as-built), PRD v0.51). A real-phone check also found fixed-date links showing **This Venture has departed.**, so Dot chose to start M4 with [fixed-date RSVPs](#m4-part-1-fixed-date-rsvps-as-built) (**Count me in** / **Can’t make it**), merged in [#104](https://github.com/digidotbee/ATLAS/pull/104). Dot's own screenshot then showed the title three times, so it now appears [only on the card](#title-only-on-the-card-as-built) (PRD v0.52, merged in [#105](https://github.com/digidotbee/ATLAS/pull/105)). Dot then chose a [preview whose picture shows the title alone](#link-preview-with-the-title-alone-as-built), with "[Planner] invited you to [Title]. Pick your dates by [deadline]." in the chat's line under it, the link sent alone and the [site icon](#site-icon-in-link-previews-as-built) beside orivoir.com (PRD v0.54), merged in [#108](https://github.com/digidotbee/ATLAS/pull/108). Lane 2 replaced the four calendars with one shared month grid that Dot approved from a mockup (PRD v0.53), merged in [#106](https://github.com/digidotbee/ATLAS/pull/106). The Dec 20 audit's refactors merged in #107 and #109–#116, and [architecture sprint 2](#venture-saves-and-crew-responses) in [#117](https://github.com/digidotbee/ATLAS/pull/117). After changing a date on her phone, Dot chose to build [**Change the date** and **Let your Crew know**](#change-the-date-and-let-your-crew-know) next, for fixed and proposed dates (PRD v0.57, merged in [#120](https://github.com/digidotbee/ATLAS/pull/120)). Dot's Messages screenshot of it showed the preview line cut off before its date, so she chose a [shorter line](#shorter-preview-line): the date and RSVP by alone (PRD v0.58, merged in [#122](https://github.com/digidotbee/ATLAS/pull/122)). M4 part 2, the [best stretches on **Review dates**](#best-stretches-on-review-dates) (DATE-01, PRD v0.59), merged in [#123](https://github.com/digidotbee/ATLAS/pull/123). On her phone, Dot then saw no sign that her answer had saved, so the invitation page now [confirms a saved answer](#saved-answer-on-the-invitation) (PRD v0.60), merged in [#124](https://github.com/digidotbee/ATLAS/pull/124). M4 part 3, [**Lock this time**](#lock-this-time) with **Share the date** (PRD v0.61, two migrations), merged in [#126](https://github.com/digidotbee/ATLAS/pull/126). Trying it on her phone, Dot couldn't find it, so the best stretch starts open (PRD v0.62); then Dot made the heat map [the only calendar](#one-calendar-to-lock-from) and asked for **Share** to be easier to find (PRD v0.63), merged together in [#127](https://github.com/digidotbee/ATLAS/pull/127). **Share** now works on a Venture that starts today without a time (PRD v0.64), merged in [#128](https://github.com/digidotbee/ATLAS/pull/128). M4 part 4, [missed RSVPs and **Let back in**](#missed-rsvps-and-let-back-in) (PRD v0.65, one migration), merged in [#129](https://github.com/digidotbee/ATLAS/pull/129). Dot then found the board's **Who** link confusing: [**Edit Venture** takes its place and the people count opens **Who**](#who-from-the-people-count) (PRD v0.66), merged in [#130](https://github.com/digidotbee/ATLAS/pull/130). A full Venture's invitation now lets a visitor [**Ask for a spot**](#ask-for-a-spot) (PRD v0.67, one migration), merged in [#131](https://github.com/digidotbee/ATLAS/pull/131). People who missed **RSVP by** can now [**Ask to come back**](#ask-to-come-back-and-notices), and requests and answers show on **Home** (PRD v0.68, one migration), merged in [#132](https://github.com/digidotbee/ATLAS/pull/132). Dot is now redesigning the app as ifcancan, ahead of the rest of M4: step 1, the [new foundation](design-system.md) (PRD v0.70), merged in [#135](https://github.com/digidotbee/ATLAS/pull/135); step 2, [the slide and the invitation](design-system.md#9-header-hero-and-waves) (PRD v0.71), is built. The [scale fixes](#ready-for-many-people) (one migration, no behavior change) merged in [#140](https://github.com/digidotbee/ATLAS/pull/140). [Older tabs can't overwrite newer edits](#older-tabs-cant-overwrite) (PRD v0.76, one migration) merged in [#142](https://github.com/digidotbee/ATLAS/pull/142). Use the [context map](context-map.md) for task reading and agent switches.

## Start here

Read AGENTS.md and this handoff first. Use the [context map](context-map.md) to select the relevant requirements and guides. See [build history](archive/build-history.md) for earlier releases.

**When sources disagree:**
- The PRD outranks the plan.
- The repo outranks any instructions from outside it.
- Point out the conflict to Dot instead of choosing for her.

## What ifcancan is

A calm, collaborative web app where a group plans a shared **Venture** of any size, from a three-hour dinner to a multi-week trip. A Planner launches it, the Crew answers before an **Opt in by** deadline or RSVPs to fixed dates, and the group plans the schedule, budget and map together. Dot decides; agents recommend.

## Where things stand

- **Live today:** https://orivoir.com on Cloudflare (December 12, 2026), with email-code sign-in against `orivoir-staging` (December 13). https://digidotbee.github.io/ATLAS/ on GitHub Pages stays browser-only, with path routes from part 4 (old hash links redirect).
  - Ventures save to `localStorage` (`atlas:data:v1`), with optional private GitHub Gist sync and a JSON backup.
  - The Supabase schema is in the repo. `orivoir-staging` has it, applied by hand in the SQL Editor (December 12); `orivoir-dev` has no migration and isn't used by any site.

- **M2, Crew and joining, complete,** in five pull requests: (1) profiles and **Finish signing up** (merged in #90); (2) the two-step wizard and proposed dates (LAUNCH-03, PRD v0.41; merged in #93); (3) memberships, the atomic join and the group link (CREW-04; merged in #97); (4) the invitation page, account first, the Crew calendar and **Copy invite** (CREW-01, CREW-02, CREW-06; merged in #98); (5) **Who** and **Review dates** (CREW-05, CREW-09; merged in #99).
- **M3, Sharing and the Venture card, in progress,** in three pull requests: (1) **Invite your Crew**'s panel and the share menu, with fixed-date **RSVP by** and **Log in** on the homepage (LAUNCH-05, LAUNCH-06; merged in #100); (2) the Venture card, which is also the Plan Board's cover (CREW-07, PRD v0.47–v0.50; merged in #101); (3) the link-preview Worker for `/invite/*` with the card image (CREW-07; merged in #102), then real-device checks.
- **Pull requests.** The log in or sign up screen merged as #85, PRD v0.41 as #87 and the schedule times as #88. M2 part 1 (merged in #90) follows #88. Check [open PRs](https://github.com/digidotbee/ATLAS/pulls) and fetch `origin` before branching.

## Moving to ifcancan.app

**Not yet.** Dot bought `ifcancan.app` at Cloudflare on December 25, 2026, and on December 26 agreed to move just before the R1 pilot, after the remaining screens and M4. Until then the app is called ifcancan but lives at `orivoir.com`, and its emails (sign-in codes and spot requests) still say ORIVOIR and come from `mail.orivoir.com`. The code screen names that email's subject and sender so people can find it in Junk (`src/ui/SignIn.tsx`), so its wording changes with the move too. The draft policy and terms keep ORIVOIR too.

The move is its own PR: the Worker's routes, the deploy address, the emails' sender and links (one migration), the code email, and the policy and terms. It needs Dot's setup in Cloudflare, Supabase, Google and Resend first. The deploy token must include the `ifcancan.app` zone, or the deploy fails. Old invitation links need redirects from `orivoir.com` that keep the path. A new address is a new place to a browser: people log in again, and a signed-out Venture saved at `orivoir.com` doesn't move, so back up first.

Internal names stay as they are, because changing them would lose saved data or connections: the `ORIVOIR_*` variables, the Supabase projects, the Worker's name and the `orivoir:` browser keys.

## Venture saves and Crew responses

[Architecture sprint 2](architecture-sprint-2.md) separates store, screen and card logic. Launch and autosave now commit proposed dates with the Venture. Sharing waits for the save. Merged in #117. Its migration, `20261221230000_atomic_venture_write.sql`, is on `orivoir-staging` (Dot checked that `write_venture` exists, December 22); apply it to any other database before that database's client deploys. The linked notes include verification and rollback steps.

The [save and invitation fixes](save-and-invitation-fixes.md) cover cloud edits during sign-out, refresh, launch and deletion, rejected availability changes and RSVP deadline validation. Review the store changes together.

## Active lanes

Several agent sessions can work at once, one per lane. Each lane has its own chat, its own branch prefix and its own PRs. Sessions can't see each other's chats, so they coordinate only through `main`, open PRs and this section.

| Lane | Owns | Branch prefix | Works on now | Leaves alone |
| --- | --- | --- | --- | --- |
| **1 · Build** | The milestone chain, in order: M1, then M2's five parts | `feat/` | [Cancel Venture](#cancel-venture) on `design/cancel-venture` (CREW-13, PRD v0.93, one migration), merged in #157. [Helping plan](#helping-plan) on `feat/help-plan` (CREW-03, BOARD-02, BOARD-06, PRD v0.90, one migration), merged in #155. [RSVP after the date is set](#rsvp-after-the-date-is-set) on `feat/ask-after-lock` (CREW-04, CREW-05, DATE-02, DATE-03, PRD v0.89, two migrations), merged in #152. [Scale fixes](#ready-for-many-people) on `feat/scale-hardening` (Dot, December 26: ready for 1,000,000 people; one migration, no behavior change), merged in #140. [Older tabs can't overwrite](#older-tabs-cant-overwrite) on `feat/stale-edits` (LAUNCH-03, DATE-03, CREW-05, PRD v0.76, one migration), merged in #142. M4 part 3, **Lock this time**, **Share the date** and the RSVP after a lock (DATE-03, DATE-04, CREW-08, PRD v0.61, merged in #126, two migrations); the heat map as the only calendar to lock from and **Share** in the header (PRD v0.62 and v0.63) merged in #127. **Share** on a Venture that starts today (CREW-08, PRD v0.64) merged in #128. M4 part 4, the lapse at **RSVP by** and **Let back in** (CREW-08, PRD v0.65, one migration), merged in #129. **Edit Venture** in the cover's top row and **Who** from the people count (PRD v0.66) merged in #130. **Ask for a spot** and **Make room** on a full Venture (CREW-02, CREW-04, CREW-05, PRD v0.67, one migration) merged in #131. **Ask to come back** and notices on **Home** (CREW-04, CREW-05, CREW-08, PRD v0.68, one migration) merged in #132. The invitation page's **Saved** confirmation (PRD v0.60) merged in #124. M4 part 2, the best stretches on **Review dates** (DATE-01, PRD v0.59), merged in #123. The shorter preview line (PRD v0.58) merged in #122. **Change the date** and **Let your Crew know** (PRD v0.57) merged in #120. M3's remaining real-phone checks, with the title only on the card (PRD v0.52, merged in #105) and the title-alone link preview with the site icon (PRD v0.54, merged in #108), plus [architecture sprint 2](architecture-sprint-2.md)'s browser and phone checks (merged in #117; listed in *Next task*); M4 part 1, fixed-date RSVPs, merged in #104. Then the rest of M4. The store split (Dec 20 audit item 2, merged in #114): `src/state/store.tsx` publishes four contexts (`useVentures`, `useCloud`, `useSync`, `useStoreActions`), so editing a Venture re-renders only the parts that read Ventures; `useStore` still returns everything, and screens use the narrow hooks. The app's header links and banners are their own components, so the app frame no longer redraws on every edit. Behavior unchanged | Restyling existing screens, `src/wildstrom/tokens.json`, and open-decision drafts. New screens, such as sign-in, may add rules to the owning `src/wildstrom/` module using existing tokens; a new token goes through Lane 2. |
| **2 · Design and quality** | WILDSTROM, accessibility and visual polish that changes no behavior | `design/`, `refactor/` | **One wordmark** on `design/one-wordmark` (PRD v0.95; no migration): the masthead’s yellow **ifcancan** in every header; the one-sheet takes the Venture card’s small mark and red name. **Larger Venture cards** on `design/larger-slide` (PRD v0.91; no migration; [below](#larger-venture-cards)), merged in #153. **The Venture photo** on `feat/venture-photo` (PRD v0.92; one migration and one dependency, as Build-lane work), merged in #154. **Fugaz One for the headlines** and the masthead’s **nocan** on `design/fugaz-one` (PRD v0.85; no migration; merged in #149). **The Crew's plan** on `design/crew-plan` ([below](#the-crews-plan); PRD v0.87; one migration; merged in #150). **DM Mono on the slide only** on `design/slide-only-mono` (PRD v0.88; no migration; merged in #151): Dot's choice, December 27. **One expanding motion** on `design/expand-motion` (PRD v0.83; no migration; merged in #147): everything that expands uses [`Reveal`](design-system.md#10-motion). **The ifcancan redesign, ahead of the rest of M4 (Dot, December 25, 2026).** Step 1, the foundation (PRD v0.70): one look, new colors, self-hosted type, buttons, fields, header and phone bar; no migration; merged in #135. Step 2 (PRD v0.71): the Venture card as a 35 mm slide on the Plan Board's cover, the invitation and the link preview, and the invitation page in the approved layout; no migration; merged in #136. Dot chose answering first on the invitation, with **Log in or sign up** under it (decision card), replacing the December 12 account-first order. Its review (PRD v0.72; no migration; merged in #137) fixes the invitation's **Opt in by**, which could show a different day than the chat preview: it now uses the Venture's time zone. Dot wants [Impeccable](https://github.com/digidotbee/impeccable)'s critique and audit run on each step's screens before they see it, from outside this repo. The invitation's proposed days now stand at 3:1; on **Review dates** and the other calendars that tint is still faint (about 1.5:1) and waits for step 4. The sun and waves left **Home** ahead of step 3, on Dot's request (merged in #138). So did the slide's new look, from Dot's picture (Dot, December 26, PRD v0.73; no migration; merged in #139): stamped title on one line, pressed **MADE WITH ALOHA**, a taller window, a rounded card, and the dates back in the chat's picture. Step 3 (PRD v0.74; no migration): the masthead, the landing page, log in, **Home**, **Ventures** and the launch steps, with the new name, still at `orivoir.com`. The first visit now explains the app, and past Ventures leave **Next up** (PRD v0.75, merged in #141; first step reworded in v0.77; no migration). The first launch step, **Set the Scene**, shows the card as the Planner types (PRD v0.78, merged in #143; its old words are back in v0.79; no migration). The slide says **FROM [NAME]** again (PRD v0.80; both merged in #144). **Set the Scene**'s idea buttons are gone (PRD v0.81; no migration; merged in #145). Step 4 (PRD v0.82; no migration; merged in #146): the Plan Board, **Review dates**, **Who** and **Invite your Crew**. Step 5 (PRD v0.84; no migration; merged in #148): **Budget**, **Edit Venture**, **Settings**, **Family profile**, the one-sheet and the not-found pages. Next: the read-only plan for the Crew, then adding ideas (Dot, December 27), the rest of M4, and [the move to ifcancan.app](#moving-to-ifcancanapp) just before the pilot. Dot approved the look (a vintage surf magazine that is still an app) from their own page, which wins over the mockup PDF. Dot approved the welcome picture: a surf photo fills the left half, [two friends mid-laugh](https://www.pexels.com/photo/laughing-female-friends-outdoors-in-nature-37576109/) by Luriko Yamaguchi (Pexels license) the top right quarter and Monument Valley the bottom right, printed like an old magazine: two inks slightly out of line, visible dots, aged paper, worn ink. Crop the friends above the cartoon print on one shirt. Still needed: the full-size surf and valley photos with their license, and confirmation that both friends signed releases. Before it: One shared calendar (PRD v0.53) merged in #106; PRD v0.55 (merged in #109) takes out its scroll box after Dot found the scrolling hard to get past, and fixes a duplicate React key: `MonthCalendar` and `src/domain/calendarDays.ts` draw setting a date, proposing dates, the Crew's answer and the counts per day, with rules in `month-calendar.css`. Refactors from the Dec 20 audit go one at a time, each picked by Dot; the nav cleanup (merged in #107) draws the header links and the phone's bottom bar from one list (`MainNav`) and moves the frame's hand-drawn icons to `headerIcons.tsx`, with identical HTML; `crewAnswer.ts` and `budget.ts` now use the shared `addDays` (merged in #112). Autosave now sends `set_proposed_dates` only when the proposed runs differ from what this tab last saved (merged in #113); loading the Ventures again, a failed send or signing out makes the next save send them again. PRD v0.56 (merged in #111) removes the legacy **Optional travel planning tools** from **Review dates**, keeping their saved fields. The CSS layering refactor (merged in #118) retires `layout-compat.css`, gives `.app-header` one rule in `shell.css` and `.btn` one base rule in `primitives.css`, and removes the travel tools' unused CSS with other dead rules, with no visual change (design system §12 names the owners). Lazy routes (merged in #115) load the planner's pages, the invitation page and the log in screen as separate files (`src/plannerPages.ts`, `React.lazy` in `App.tsx`), so a group link skips the planner's code; the planner starts its own file at once, and a tab left open across a deploy reloads once if a page's old file is gone (`main.tsx`). Those icons still predate design system §7's Lucide rule; swapping them is a look change for Dot. Compact [Schedule calendar](#schedule-times-as-built) complete in both themes. Email documentation reconciliation complete. R1 email scope is sign-in codes (D3/D4) and the request emails of PRD v0.67 and v0.68. Actual-font inspection remains open. Self-hosting the app's fonts (D14) is done in redesign step 1. Reduced-motion cleanup and `.icon-tile` remain queued (*Known issues*). **Ticket for after R1, not started (Dot, December 23, 2026):** [a new Venture card when the date changes](implementation-plan.md#ticket-new-card-date-change); the design needs Dot's approval before the Build lane builds it. | `src/state/`, `src/storage/`, `supabase/`, `package.json`, CI workflows |
| **3 · Decisions and docs** | Docs-only drafts of open decisions, with a recommendation for each | `docs/` | D13 (M9), the D14 drafts, and the open paid-link rule refinements | All code |
| **Plan Board · approved parallel work** | Board UI, store, tests and related guides | `feat/plan-board-food-gear` | **Public place** or **Someone’s home** on an option’s place, and **Can see home addresses** on **Who**, on `feat/home-address-private` (BOARD-06, CREW-05, PRD v0.86; one migration), merged in #150. Planner increment reconciled with #81, #82 and #84. [BOARD-09](user-stories.md#board-09) and shared M5 acceptance remain open. | Migrations, dependencies, workflows, hosted setup and the Build lane’s next milestone |

The rules every lane follows are in [`AGENTS.md`](../AGENTS.md#working-in-lanes).

## Plan Board increment

[Build notes](archive/build-history.md#plan-board-increment)

## M1 part 2, as built

[Build notes](archive/build-history.md#m1-part-2-as-built)

## M1 part 3, as built

[Build notes](archive/build-history.md#m1-part-3-as-built)

## M1 part 4, as built

[Build notes](archive/build-history.md#m1-part-4-as-built)

## Log in or sign up screen, as built

[Build notes](archive/build-history.md#log-in-or-sign-up-screen-as-built)

## Schedule times, as built

[Build notes](archive/build-history.md#schedule-times-as-built)

## M2 part 1, as built

[Build notes](archive/build-history.md#m2-part-1-as-built)

## M2 part 2, as built

[Build notes](archive/build-history.md#m2-part-2-as-built)

## M2 part 3, as built

[Build notes](archive/build-history.md#m2-part-3-as-built)

## M2 part 4, as built

[Build notes](archive/build-history.md#m2-part-4-as-built)

## M2 part 5, as built

[Build notes](archive/build-history.md#m2-part-5-as-built)

## M3 part 1, as built

[Build notes](archive/build-history.md#m3-part-1-as-built)

## M3 part 2, as built

[Build notes](archive/build-history.md#m3-part-2-as-built)

## M3 part 3, as built

[Build notes](archive/build-history.md#m3-part-3-as-built)

## Link preview with the title alone, as built

Since PRD v0.73 the picture also shows the dates.

[Build notes](archive/build-history.md#link-preview-with-the-title-alone-as-built)

## Site icon in link previews, as built

[Build notes](archive/build-history.md#site-icon-in-link-previews-as-built)

## Title only on the card, as built

[Build notes](archive/build-history.md#title-only-on-the-card-as-built)

## M4 part 1, fixed-date RSVPs, as built

[Build notes](archive/build-history.md#m4-part-1-fixed-date-rsvps-as-built)

## Shorter group links and message, as built

[Build notes](archive/build-history.md#shorter-group-links-and-message-as-built)

## Change the date and Let your Crew know

Dot found changing a date on her phone unintuitive, then had to hunt for resharing in **Invite your Crew** (December 23). She chose to build this next, ahead of ranked stretches, for fixed and proposed dates, with a short message sent with the link ([PRD v0.57](prd.md#date-lock-in), [DATE-03](user-stories.md#date-03), [LAUNCH-03](user-stories.md#launch-03)). **Change the date** sits on the Plan Board's cover and opens one panel (`ChangeDate.tsx`): the new dates over **Was [dates]**, the old ones ringed on the shared calendar, times, a new **RSVP by** and how many people have answered. **Edit Venture**'s schedule opens the same panel. Saving waits for the account (`saveChange` in the store); a failed save puts the old date back. The migration `20261223170000_m4_change_date.sql` adds a trigger that resets every RSVP whenever a launched Venture's dates or times change, and refuses a new date once it has started. Then **Let your Crew know** (`LetCrewKnow.tsx`, sharing through `useInviteShare.ts`, which **Invite your Crew** now uses too) leads the cover; **Not now** leaves **New date · Not shared yet** on the board and **Who** (`unsharedChange`, kept in `planning_data`). **Save proposed dates** now returns to the board with the same step. Still to come: the availability heatmap in the panel for a locked Venture, with **Lock this time**. Merged in #120 (December 23). A phone tab left open across the deploy kept the old version until Dot reloaded it.

## Shorter preview line

Dot's Android Messages screenshot after **Let your Crew know** showed the chat's line under the preview cut off before its date (“Dot invited you to Fountainbleu on Sat, De…”). She chose, after a mockup, the date and RSVP by alone (PRD v0.58, CREW-07): “Sat, Dec 26. RSVP by Wed, Dec 23.”, or “Pick your dates by Sat, Dec 26.” for proposed dates. `previewLine` in `src/domain/ventureCard.ts` joins the words inside each date and the RSVP by with no-break spaces, so a chat never wraps inside them; a range may break at its dash. No migration. The card picture is unchanged, so its version and cache stay.
Merged in #122 (December 23).

## Best stretches on Review dates

M4 part 2 ([DATE-01](user-stories.md#date-01), [PRD v0.59](prd.md#date-lock-in)), after Dot's go (December 23). **Review dates**' voting workspace is **Who can make it?**, a title that opens into the card with a slide and fade (`Reveal.tsx`, Dot's choice after seeing the first version). Inside, the counts per day come first with the open stretch ringed (the grid's existing `current` look, named in the legend), then, with a length set, the three best stretches (`BestStretches.tsx`), the time left to opt in (`OptInCountdown.tsx`, shared with the board's cover) and **See who**, which opens each answer as a pill (a pending answer reads **No answer yet** in a dashed pill, apart from **None of these work**). `rankStretches` in `src/domain/stretches.ts` ranks every stretch of the length that fits inside one proposed run: by how many can make all of it, then part, then earliest first, each person once. Its summary names the day when every partial answer picked the same single day (**4 for all 3 days · 1 for Saturday only**), and reads **N for part** otherwise. Tapping a stretch opens who can make which days. Without a length, counts per day only. No migration. The opening animates the height (grid rows), which design system §10 otherwise avoids, so the page below moves smoothly; it runs only without reduced motion. Claude's calls, for Dot to revise: three stretches shown, **Best days** for a one-day length, **N for both days** for a two-day stretch, and the legend's **Ringed: [dates]**. The heatmap inside **Change the date** for a locked Venture, with **Lock this time**, is part 3. Merged in #123 (December 23).

## Saved answer on the invitation

Answering on her phone, Dot saw nothing to say her answer had saved or reached the Planner (December 23). Once an answer or RSVP saves, the invitation page shows **Saved. [Planner] can see your answer.** (**…can see you’re in.**, **…can see you can’t make it.**) under the buttons (`SavedNote` in `InvitePage.tsx`, `.invite-saved` in `sign-in.css`), scrolled into view, because the first answer redraws the form above where a phone is. ifcancan sends the Planner no message, so the line says only that the Planner can see it (on **Who** and **Review dates**). A calendar tap clears it until that change saves. PRD v0.60, [CREW-01](user-stories.md#crew-01), no migration. Dot chose to invite guests to make an account here with M5, when an account keeps the guest's answer (CREW-03's linking) and opens the Plan Board.

## Lock this time

M4 part 3 ([DATE-03](user-stories.md#date-03), [DATE-04](user-stories.md#date-04), [CREW-08](user-stories.md#crew-08), [PRD v0.61](prd.md#date-lock-in)), after Dot's go (December 23). On **Review dates**, an opened stretch, or the date picker below, opens **Lock this time** (`LockDate.tsx`): the dates, optional times and **RSVP by**. `saveChange` holds the panel until the account has the lock; a failed save changes nothing. The Venture card then shows the locked date itself, after Dot saw a separate message above it on a phone: a lock beside the dates, **The date is set.** and **RSVP by** (`locked` in `CardFields`; the invitation page's card too, where an **Opt in by** on a dated Venture means it was locked). **Share the date** sits above the card in **Invite your Crew**'s row (`InviteCrew.tsx`) and sends the original link alone; the row and **Who** read **Not shared yet**, then **Shared** (`dateShared` in `planning_data`). A completed share saves at once (`savePending`), because the 0.8-second autosave could be lost when the Planner left for the chat; **Let your Crew know** had the same gap. The migration `20261223213000_m4_lock_this_time.sql` adds `locked_at` and a trigger that checks **RSVP by** when a date decision locks, and `invitation()` now says why joining closed (`closed_reason`). A date locked before anyone answered opens like a fixed date (Dot's choice): `ventures_lock` sets `open_after_lock` once, at the lock (`20261223222000_m4_lock_before_answers.sql`), and `openAfterLock` on the Venture brings back **Invite your Crew**. **Change the date** shows the counts per day when the Venture had proposed dates. Not here: the lapse at **RSVP by** and **Let back in** (part 4). Merged in #126 (December 23). On the live site Dot couldn't tell it was built: **Lock this time** was inside a closed **Best days** row with nothing to say it opened. The best stretch now starts open and each row has a chevron (PRD v0.62), and the ⋯ menu opens rightward when a long title pushes its button to the left edge. No migration.

## One calendar to lock from

Dot: locking still felt wrong (December 23). The heat map couldn't be tapped while a second, blank calendar under it could. In an account, proposed dates now lock from the counts per day (`DayCounts` in `CrewCalendar.tsx`, `WhoCanMake` in `DatesTab.tsx`, `stretchAt` in `stretches.ts`): the best date starts chosen, a tap chooses another, and the button names it (`lockLabel` in `LockDate.tsx`). The confirming panel stays, because a lock can't be undone. `ManualDates` remains only for Ventures without proposed dates or saved in one browser. The Plan Board names the leading date (`leadingStretch`). **Share** sits in the header on every page of a Venture once **Invite your Crew** has set up its link (`HeaderShare.tsx`, loaded with the planner's pages); it sends the link, with the change message when new dates are waiting. The Crew still sees only the card, dates and RSVP from that link; the Plan Board opens to them in M5. PRD v0.63, no migration. Merged in #127 (December 24).

## Missed RSVPs and Let back in

M4 part 4 ([CREW-08](user-stories.md#crew-08), [PRD v0.65](prd.md#date-lock-in)), after Dot's go (December 24). When **RSVP by** passes, a member who never answered leaves the Crew: **Who** lists them last as **Didn’t respond**, their spot opens, and their link shows **This Venture has departed.** No timer runs. `member_lapsed` works it out on every read, and the `ventures_lapse` trigger stores it before any save that would move the deadline, so **Change the date** brings nobody back by itself. **Let back in** (`let_back_in`) restores the entry; the person's own link was never revoked, so it works again, until the Venture starts (`let_back_in_at`). It is refused when **Max crew opt-ins** is full. `useCrewRoster` keeps `lapsed` apart from `members`, so every count leaves them out. Claude's calls, for Dot to revise: answering until the start, the refusal when full, and the wording. **Request to follow** on the departure screen waits for M7. Someone who lapsed without an account can still join as a new person from another browser while a fixed date is open, because nothing identifies them there. The migration is `20261224160000_m4_rsvp_lapse.sql`; it takes every deadline from `rsvp_closes`. Merged in #129 (December 24).

## Who from the people count

Dot found the **Who** link beside **Invite your Crew** confusing (December 24). **Edit Venture**, with a pencil, takes its place at the top of the Plan Board's cover (`InviteCrew.tsx`). The last part of the count under the card opens **Who** (`PeopleCount` in `PlanBoard.tsx`): **8 people** in **1 of 10 spots filled · 8 people**, or the spots filled until a headcount is set, which is Claude's call for Dot to revise. PRD v0.66, [CREW-05](user-stories.md#crew-05), no migration. Merged in #130 (December 24). Since PRD v0.94 the whole count is one link, because Dot expected the spots filled to open **Who** too (December 28; `fix/spots-filled-link`, no migration).

## Ask for a spot

Dot opened a full Venture's link on her phone and found a dead end: **This Venture has departed. All 1 spots are filled.** (December 24). She chose to build [PRD v0.67](prd.md#crew-opt-in-and-sharing) ([CREW-02](user-stories.md#crew-02), [CREW-04](user-stories.md#crew-04), [CREW-05](user-stories.md#crew-05)), an exception to the pause on new decisions before R1. Shown a first build where a guest asked with only a name and nothing was sent, she changed it: asking takes an account, then the page says the Planner has been notified and offers a notification back. Signed out, the page shows the log in choices (`AskForSpot` in `InvitePage.tsx`); a mark kept for that tab (`atlas:asking:` in `src/cloud/crew.ts`) makes the return from log in send the request. `AskedForSpot` shows **[Planner] has been notified.** and **Email me if there’s room**. Dot chose email for both. `send_email` in the migration posts to Resend through `pg_net` after the transaction commits, from **greetings@mail.orivoir.com**, with the Vault secret `resend_api_key`; without it nothing is sent and the page says only that the Planner can see the request. **Notified** means the email was handed over, not that it arrived: `pg_net` doesn't retry, and failures show in its response table (`net._http_response`) and Resend’s logs. Not sent for real yet. `SpotRequests.tsx` shows the Planner who asked, on the Plan Board's cover and **Who**. **Make room** raises the limit in the database and holds the spot for that person, so the screen loads the Venture again straight after (PRD v0.76). The join functions find a held spot by the account, so their inputs are unchanged. **Log in** under **Already answered?** and **Open Plan Board** for the Planner (`venture_id` in `invitation()`, sent only to the Planner's account) are on the same page. The migration is `20261224213000_m4_ask_for_a_spot.sql`; it redefines `invitation`, `join_venture`, `rsvp_venture` and `let_back_in` to count held spots. Merged in #131 (December 24).

## RSVP after the date is set

Dot found that a locked date closed joining (December 27), then settled the rule (December 28, [PRD v0.89](prd.md#crew-opt-in-and-sharing), [CREW-04](user-stories.md#crew-04), [CREW-05](user-stories.md#crew-05), [DATE-03](user-stories.md#date-03)): until **RSVP by**, anyone with the link can RSVP to a locked date, up to **Max crew opt-ins**; asking is only for a full Venture or after **RSVP by**. `joining_open` in `20261228220000_m4_rsvp_after_lock.sql` is that rule, and it redefines `invitation` to match. `asking_open` in `20261228000000_m4_ask_after_lock.sql` is `joining_open`, or any dated Venture that hasn't started. `rsvp_venture` admits the account a spot is held for after joining has closed, and sets `let_back_in_at` past **RSVP by** so the answer can change until the start. `crew_spot_requests` says `late` after **RSVP by**, which turns **Make room** into **Let in** (`SpotRequests.tsx`). `departedTitle` in `InvitePage.tsx` picks the heading. Between the voting deadline and the lock nobody can ask, and the page says to come back once the date is set. `open_after_lock` now only chooses between **Invite your Crew** and **Share the date** (`isLockedDate`). Dot also renamed **Opt in by** to **Pick your dates by** on the Planner's screens; the code still says `optInBy`. Both migrations only replace functions, and the live client keeps working once they run.

## Ask to come back and notices

Dot said yes to the same request for people who missed **RSVP by**, then asked for requests and approvals in the app as well as by email, and agreed to a small version with no inbox before R1 (December 24, [PRD v0.68](prd.md#crew-opt-in-and-sharing), [CREW-08](user-stories.md#crew-08), [CREW-05](user-stories.md#crew-05)). `ask_for_spot` now also takes the private response token this browser holds, which proves a guest's lapsed entry is theirs; the entry is linked to their account, and the request points at it (`spot_requests.membership_id`). `make_room` on such a request returns the entry at once through `restore_member`, which **Let back in** on **Who** uses too, so either one finishes the request and sends the email the person chose. `my_notices` works out both kinds of notice on each read, with nothing stored; `NoticesProvider` (`Notices.tsx`) asks for them on each page, on return to the tab and each minute in view, and shares them with **Home** (`NoticeList`) and the menu's number (`MainNav`). The migration is `20261224233000_m4_ask_to_come_back.sql`. The live client keeps working once it runs; without it, the new client shows no notices and its requests fail. A log in tap made before the sign-in check finished could lose the request; it's now kept (`askAfterLogin` in `useInvitationResponse.ts`, found when its test failed once in CI, December 25).

## The Crew's plan

Dot chose this from a decision card (December 27, [PRD v0.87](prd.md#revision-history), [CREW-01](user-stories.md#crew-01)). `crew_plan(group_token, response_token)` picks what's decided out of `planning_data` for one member who holds a spot and isn't **Can't make it**; everything else stays in the database, and the SQL test plants the word SECRET in each field that must not leave. `CrewPlan.tsx` draws it under the answer in `InvitePage`. If the read fails, the page stays as it was. `keep_response` links a guest's entry to the account they log in with. The tap on **Log in or sign up** is remembered for the tab (`isKeeping`), so a shared phone never links someone else's answer by itself. The migration is `20261227040000_crew_plan.sql`; the live client keeps working once it runs, and without it the new client shows no plan.

## Helping plan

Dot chose this from mockups and then asked that a day also divides by time (December 28, [PRD v0.90](prd.md#revision-history), [CREW-03](user-stories.md#crew-03), [BOARD-02](user-stories.md#board-02), [BOARD-06](user-stories.md#board-06)). It is built on `feat/help-plan`. `ask_to_help` marks the member's row (`memberships.help_request`), and `set_helps_plan` sets `role` to `collaborator` or takes it back. The Planner can also turn on **Can add ideas** on **Who** for anyone who logged in, without a request (Dot, December 28). Ideas live in `crew_ideas`, which nobody reads directly: `crew_ideas()` serves the Crew by first name and `planner_ideas()` the Planner. A Collaborator never writes `planning_data`. **Add to the plan** (`planIdea` in `board.ts`) saves an item with the idea's own ID, and `open_ideas` leaves out any idea whose ID is in the plan, so there's one save and nothing to keep in step.

Times within a day are `when` on a board decision (`morning`, `afternoon`, `evening` or HH:mm); a chosen option's own `time` comes first (`entryWhen`). `byPart` in `dayParts.ts` orders a day for the board, `CrewPlan` and the one-sheet, and `dividesDay` says when it gets headings: only once the Planner chose a part of that day (Dot, December 28). `crew_plan` now returns `part`. The migration is `20261228230000_help_plan.sql`; the live client keeps working once it runs, and without it the new **Who** and Plan Board can't load the Crew.

Not built: the Planner's own open questions still don't reach the Crew, nobody votes on ideas, and a request to help shows on the Plan Board and **Who**, not on **Home**.

## Cancel Venture

Only the Planner cancels, from the bottom of **Edit Venture**, and it's final ([PRD v0.93](prd.md#cancelling-a-venture), [CREW-13](user-stories.md#crew-13)). `cancelVenture` in `useCloudVentures.ts` saves through `write_venture` before anything changes on screen, so a failed save leaves the Venture live. `ventures.cancelled_at` keeps the server's first time. After that a trigger (`ventures_keep_cancelled`) keeps the row as it was, except having told the Crew, and `refuse_when_cancelled` refuses every write to the Crew's tables, ideas and proposed dates. A new table the Crew writes needs that trigger too. `invitation` and `invite_preview` return only the title, dates and Planner's first name, `crew_plan` and `crew_ideas` return nothing, and `invitation_photo` stops the photo everywhere. `TripView` shows `CancelledBoard` instead of every Venture page.

**Exit Venture** shows only where **Cancel Venture** doesn't (`canCancel`; Dot, December 28).

The migration is `20261229020000_cancel_venture.sql`, after `20261229010000_venture_photos.sql`; the client reads `cancelled_at`, so it must run first. Not built: side plans (M8), **Following** and the calendar feed, which don't exist yet. A cancelled Venture is kept until its cleanup job exists.

Next in M4: **Delete account** (CREW-14), the calendar feed, then the nudges.

## Larger Venture cards

Dot moved larger Venture cards with an uploaded photo into R1 (December 28, [PRD v0.91](prd.md#crew-opt-in-and-sharing), [CREW-07](user-stories.md#crew-07)). Part 1, the larger slide, has no migration: every use shares one window, 900 × 600, in `src/domain/card/layout.ts`, and the chat's picture is the invitation's slide on `--deep`, 1200 × 960. To check on a phone, with a new message: whether Messages, WhatsApp and iPhone show the taller picture whole. If one trims it, the fallback is the same slide, smaller, in the old 1200 × 628.

Merged in #153 and live (December 28).

Part 2, the photo ([PRD v0.92](prd.md#crew-opt-in-and-sharing)), is merged in #154 (`feat/venture-photo`). `VenturePhoto.tsx` under the card adds, moves and removes it; `photo.ts` crops and re-saves it in the browser; `src/cloud/photos.ts` keeps two files per photo in the private `venture-photos` bucket: the framed picture, and the whole photo for **Move**, which only the Planner reads. `photo_path` and `photo_position` go through `write_venture` like any other edit; a payload without them keeps the photo, so older tabs are safe. The invitation loads `/invite/<token>/photo.jpg` from the Worker, which reads the bucket with the link in the `x-invitation-token` header; the bucket's policy checks it (`invitation_photo`). Checked against a local Supabase and the Worker's own runtime, and live by Dot (December 28): adding a photo, the whole slide in the chat's picture, and the photo on the invitation. The Worker asks the database before serving any picture with a photo, so a removed one stops at once. If deleting old files fails twice, they stay, private to the Planner, until the next photo change or the Venture is deleted. The migration is `20261229010000_venture_photos.sql`, and it must run before the client deploys, which reads the new columns.

## Headcount starts at one adult

**Add adults and children** started at 4 people because every **Family profile** was saved with 2 adults and 2 children, chosen or not (Dot, December 25). `defaultProfile` now has 1 and 0, and `oneAdultDefault` in `src/domain/migrate.ts` clears a saved 2 and 2 once, marked by `startsAtOneAdult`, so a family of four can choose it again. Other usual numbers stay, and saved Ventures keep their counts. PRD v0.69, [LAUNCH-04](user-stories.md#launch-04), no migration. Merged in #133 (December 25).

## Ready for many people

Dot asked for performance and bugs to be addressed now, so the app can grow to 1,000,000 people (December 26). Merged in #140, with nothing a person would see changed:

- **Database:** `20261226200000_scale_indexes.sql` adds the five missing foreign-key indexes. On a made-up database of 1,000,000 accounts, the notices check that every signed-in tab makes each minute went from about 37 ms to 3 ms, deleting a Venture from 788 ms to 1 ms and deleting an account from 1 second to 1 ms. `supabase/tests/sql/scale_indexes.sql` fails if a new foreign key has no index.
- **Saves:** an edit waiting to save is sent when the tab is hidden, and small saves are marked to outlive the page (`fetchPastClose` in `repo.ts`), so closing the app right after an edit is less likely to lose it. Not checked on a real phone.
- **Invitation Worker:** a slow database holds the page for at most 3 seconds, extra words on a picture's address no longer draw it again, a `$` in a title previews as typed, and a very long title no longer slows the card.
- **Hosting:** built files are kept by browsers for a year (`src/buildHeaders.ts` names each file in `_headers`), and every page carries security headers (`public/_headers`, `src/worker/headers.ts`). `script-src 'self'` blocks scripts from other sites: a map, a CAPTCHA or an analytics script needs its address added in both files, including a script Cloudflare injects itself, such as Web Analytics.

Nothing yet limits how many Ventures or guest answers one person can create; Dot chose to leave limits until the pilot (December 26).

<a id="older-tabs-cant-overwrite"></a>

## Older tabs can't overwrite

Dot chose this from a decision card (December 26, [PRD v0.76](prd.md#revision-history), [LAUNCH-03](user-stories.md#launch-03)). Each saved version of a Venture has an ID, `ventures.revision`, renewed by every change, **Make room**'s included. A save names the versions it was made from (`made_from`) and its own new ID (`saving_as`). If the Venture has moved on, `write_venture` writes nothing and returns the newer row, or `gone` if it was deleted. The tab shows that version with a notice that stays until **Got it** (`replaced` in `useCloudVentures.ts`, the banner in `App.tsx`); signing out stops once so the notice is seen. A save whose answer was lost keeps its ID, so a retry is never refused by the tab's own earlier save. **Make room** and **Take back the spot** now reload the Venture instead of editing this screen's limit. A window also loads newer versions when it gets focus, so a refusal should be rare. Edits aren't merged: whatever was typed in the older tab since its version is lost, and the notice says so. The migration is `20261226210000_refuse_outdated_saves.sql`; the new client reads `revision`, so it must run first. A tab still running the client from before this isn't checked until it reloads.

## Next task: M3, Sharing and the Venture card

M4 part 1 (fixed-date RSVPs) merged in #104. The title appearing only on the card (PRD v0.52) merged in #105. The title-alone link preview and the site icon (PRD v0.54) merged in #108. Architecture sprint 2 (#117) adds its own checks to the list below: a fixed date and several proposed ranges across two browser sessions, and on a real phone a slow save, a failed save then a retry, and a cancelled share sheet. Sharing now waits for the save, so also check whether a slow save makes the phone show ifcancan's own menu (**More apps**, **Copy invite**, **Email**) instead of its share sheet. M3's remaining phone checks continue.

M3 per the plan, in three parts. Parts 1 and 2 merged (*M3 part 1, as built*; *M3 part 2, as built*). Part 3 (merged in #102) adds the Worker that serves `/invite/*` with preview tags and draws the card picture from part 2's `ventureCardSvg` on request, cached by a version made from the card's fields (D1, *M3 part 3, as built*). Cloudflare is on Workers Paid, so the picture shows. The real-device checks the plan lists close M3. Done so far: Android Messages shows the card picture (December 19), which led to shorter group links and a short shared message (PRD v0.51). Dot's own Android screenshot (December 20) showed the title three times (PRD v0.52), then a comparison with another app's preview led to the title-alone picture with "[Planner] invited you to [Title]" under it, the invitation page's words, which Dot chose (PRD v0.54). Messages on Android showed only orivoir.com under v0.52's card (December 20). An iPhone shows the card (Ray, December 20, secondhand). Android Messages (Dot, December 23): the site icon shows; the bar under a Storm picture is navy, taken from the picture, not the theme color; the line stops at two lines, which cut off v0.54's date and led to PRD v0.58's shorter line; and the same link gets a fresh preview after a date change, so **Share the date** can use the original link there. Still to check, each with a new message: that a link-only message hides the address in Messages on Android and iPhone and that v0.58's line fits, iPhone's handling of an old preview for the same link, WhatsApp, Mail, Slack or Discord, and an Android phone receiving a text from an iPhone. Then the rest of M4: part 2 (best stretches) merged in #123; part 3, [**Lock this time**](#lock-this-time), **Share the date** and the RSVP after a lock (DATE-03, DATE-04, CREW-08), merged in #126; part 4, [the lapse at **RSVP by** with **Let back in**](#missed-rsvps-and-let-back-in) (CREW-08), merged in #129; part 5 is DATE-02, when no date works for everyone. A check part 3 adds on real phones: **Share the date** into a chat that already has the invitation, on an iPhone.

## Waiting on Dot

These happen outside the repo. Agents never ask for keys in chat: Dot enters secrets in GitHub, Supabase or Cloudflare herself.

**To do for PRD v0.67's emails:** Dot creates a sending-only Resend key and saves it in `orivoir-staging`'s Vault as `resend_api_key`. The site works without it, but nobody is emailed.

**Done:** Dot ran `20261229020000_cancel_venture.sql` (PRD v0.93) on `orivoir-staging` (December 28). Any other database needs it, after `20261229010000_venture_photos.sql`, before its client deploys.

**Done:** Dot ran `20261229010000_venture_photos.sql` (PRD v0.92) on `orivoir-staging` (December 28). Any other database needs it before its client deploys: the client reads columns it adds.
**Done:** Dot ran `20261228230000_help_plan.sql` (PRD v0.90) on `orivoir-staging` (December 28). Any other database needs it, after both of v0.89's, before its client deploys.

**Done:** Dot ran `20261228000000_m4_ask_after_lock.sql`, then `20261228220000_m4_rsvp_after_lock.sql` (PRD v0.89), on `orivoir-staging` (December 28). Any other database needs both, in that order, after `20261227040000_crew_plan.sql`, before its client deploys.

**Done:** Dot ran `20261227030000_home_addresses.sql` (PRD v0.86), then `20261227040000_crew_plan.sql` (PRD v0.87), on `orivoir-staging` (December 27). Any other database needs both, in that order: without them, nobody can be approved for home addresses and the Crew’s plan stays hidden.

**Done:** Dot ran the older-tabs migration (`20261226210000_refuse_outdated_saves.sql`, PRD v0.76) on `orivoir-staging` (December 26). Any other database needs it before its client deploys: the client reads a column it adds.

**Done:** Dot ran the scale indexes migration (`20261226200000_scale_indexes.sql`) on `orivoir-staging` (December 26). Any other database can take it at any time; the site works without it, only slower with many people.

**Done:** Dot ran the **Ask to come back** migration (`20261224233000_m4_ask_to_come_back.sql`, PRD v0.68) on `orivoir-staging` (December 24). Any other database needs it, after `20261224213000_m4_ask_for_a_spot.sql`, before its client deploys.

**Done:** Dot ran the **Ask for a spot** migration (`20261224213000_m4_ask_for_a_spot.sql`, PRD v0.67) on `orivoir-staging` (December 24). Any other database needs it, after `20261224160000_m4_rsvp_lapse.sql`, before its client deploys.

**Done:** Dot ran the missed-RSVP migration (`20261224160000_m4_rsvp_lapse.sql`, PRD v0.65) on `orivoir-staging` (December 24). Any other database needs it, after `20261224150000_m4_untimed_rsvp_day.sql`, before its client deploys.

**Done:** Dot ran the same-day Share migration (`20261224150000_m4_untimed_rsvp_day.sql`, PRD v0.64) on `orivoir-staging` (December 24). Any other database needs it before its client deploys.

**Done:** Dot ran the two **Lock this time** migrations (`20261223213000_m4_lock_this_time.sql`, then `20261223222000_m4_lock_before_answers.sql`) on `orivoir-staging` (December 23). Any other database needs both, in that order, before its client deploys: the client reads a column the second one adds.

**Done:** Dot ran the change-the-date migration (`20261223170000_m4_change_date.sql`) on `orivoir-staging` (December 23). It adds the trigger that resets RSVPs when a launched Venture's date changes.

**Done:** `orivoir.com`'s nameservers moved to Cloudflare (Dot, November 26, 2026). Resend's DNS records and M1 part 4 no longer wait on DNS.

**Done:** Resend (D3) for `orivoir-dev` (Dot, December 5, 2026). The sending domain `mail.orivoir.com` is verified in Resend (US East; open and click tracking off), with its DKIM, SPF, MX and return-path records in Cloudflare, all **DNS only**. `orivoir.com` already had a DMARC record. `orivoir-dev` sends auth email through Resend's Supabase integration as **ORIVOIR <greetings@mail.orivoir.com>**; a test invitation reached a Gmail inbox. Free plan: 100 emails a day, 3,000 a month, shared by every project ([pricing](https://resend.com/pricing)).

**Fixed (Dot, December 12, 2026):** `orivoir-staging` email. Earlier notes: its SMTP settings were entered by hand (`smtp.resend.com`, port 465, user `resend`, a sending-only key), but test invitations fail with *Error sending invite email* and nothing reaches Resend's logs, so the login is refused before Resend (December 10, during a Supabase maintenance notice). Nothing needs it until M1 part 2's hosted end-to-end runs. Next try: retry, then port 587, then Resend's Supabase integration for staging. Production gets the same setup when it's created.

**Done:** two free Supabase projects, `orivoir-dev` and `orivoir-staging`, in a Free organization, with two-factor sign-in on Dot's Supabase account (Dot, December 2026). M1 part 2 is built and tested against a local Supabase only. To try it on `orivoir-dev`, Dot does these in the Supabase dashboard (no keys in chat):
   - **Authentication → Emails:** paste the body of `supabase/templates/sign-in-code.html` into both **Magic link** and **Confirm signup**, with the subject “Your ORIVOIR code”, so emails carry the 6-digit code instead of a link.
   - **Migrations:** apply `supabase/migrations/` to the project. From M2 part 1 they also create the private `profile-photos` Storage bucket and its policies. The agent can add a GitHub Actions workflow for this once Dot adds the project's access token and database password as GitHub secrets.
   - Which build points at which project: `orivoir.com` uses the project named in the `ORIVOIR_SUPABASE_*` repository variables (*M1 part 4, as built*); GitHub Pages stays browser-only.

**Done:** Continue with Google on `orivoir.com`, against `orivoir-staging` (Dot, December 13, 2026). Google Cloud project `ORIVOIR` (billing disabled, so the Google Cloud free trial ending on March 14, 2027 can't stop it) has a Web application client with `https://orivoir.com` as its JavaScript origin and staging's callback as its redirect URI. Staging has the Google provider and the `https://orivoir.com/login*` redirect URL, and the repository variable `ORIVOIR_GOOGLE_SIGN_IN` is `on`. The app is in Google's **Testing** mode, so only its listed test users can sign in. What production still needs is in the plan's [R1 gate](implementation-plan.md#m4--date-decision-and-lock-in).

**Done:** `orivoir.com` on Cloudflare (Dot, December 12, 2026). The `CLOUDFLARE_API_TOKEN` secret comes from the **Edit Cloudflare Workers** template, narrowed to the `orivoir.com` zone, with no DNS permissions; it expires in December 2027, and deploys fail until it's replaced. It attached the custom domain itself. Two leftover registrar parking **A** records on the bare domain had to be deleted first, because a custom domain can't attach over them. The Email Routing records were untouched and `privacy@` still delivers. `www.orivoir.com` isn't served yet; a redirect is a small follow-up. Never proxy the Resend records, which stay **DNS only**.

**Done:** Dot confirmed that the staging profiles migration (20261212210000_m2_profiles.sql) was applied. Part 1 merged in #90.

**Done:** the architecture sprint 2 migration (`20261221230000_atomic_venture_write.sql`) is on `orivoir-staging`: Dot's check found `write_venture` (December 22). The client calls only it to launch and save a Venture. #117 merged.

**Done:** Dot ran the M3 part 3 migration (`20261219020000_m3_link_previews.sql`) on `orivoir-staging` (December 19). It adds the read-only `invite_preview` function the Worker calls. Part 3 merged in #102.

**Done:** Dot ran the M4 part 1 migration (`20261219233000_m4_fixed_date_rsvp.sql`) on `orivoir-staging` (December 19). It adds each member's RSVP and the functions the invitation page calls.

**Done:** Dot ran the shorter group links migration (`20261219180000_m3_short_group_links.sql`) on `orivoir-staging` (December 19). It merged in #103.

**Done (December 19): Cloudflare on Workers Paid (D1).** Android Messages shows the card picture. Paid includes 30 million CPU milliseconds and 10 million requests a month ([pricing](https://developers.cloudflare.com/workers/platform/pricing/)); at the measured speed that covers tens of thousands of pictures a month (estimate).

**Done:** Dot ran the M3 part 1 migration (`20261218170000_m3_sharing.sql`) on `orivoir-staging` (December 18). Part 1 merged in #100. Part 2 has no migration.

**Done:** Dot ran the M2 part 5 migration (`20261217220000_m2_who.sql`) on `orivoir-staging` (December 17). Part 5 merged in #99.

**Done:** Dot ran the M2 part 4 migration (`20261217200000_m2_invitation.sql`) on `orivoir-staging` (December 17). Part 4 merged in #98.

**Done:** Dot ran the M2 part 3 migration (`20261217180000_m2_memberships.sql`) on `orivoir-staging` (December 17).

**Done:** Dot ran the M2 part 2 migration (`20261216170000_m2_proposed_dates.sql`) on `orivoir-staging` (December 17). Part 2 merged in #93.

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

**Open product question:** should ifcancan collect children's ages for planning and headcount? No story asks for them, and the app deletes saved ages on load (#37). Collecting them would need a PRD decision, a story and a code change.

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
- **Style:** hand-written WILDSTROM CSS (the ordered `src/theme.css` entry point and `src/wildstrom/` modules), with one look for everyone. Every part that expands, new ones included, uses `Reveal` ([design system §10](design-system.md#10-motion)). No Tailwind or other CSS framework, and no color or font changes without Dot.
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

- **Check `origin/main` before branching and before pushing.** Other sessions merge too. After merging PRs that touch the same lines, diff what each one added against `main` to catch dropped text.
- **GitHub's GraphQL API is blocked in some sandboxes,** so `gh pr create` and `gh pr list` fail. Use the REST API:
  - open a PR: `gh api repos/digidotbee/atlas/pulls --method POST --input body.json`, and PATCH to edit
  - list open PRs: `gh api 'repos/digidotbee/atlas/pulls?state=open'`
  - CI results: `gh api repos/digidotbee/atlas/commits/<sha>/check-runs`
- **Dot sometimes merges on GitHub herself.** Check a PR's state and `origin/main` before acting on it.
- **Some sandboxes can't delete remote branches.** Leave merged branches for Dot.
- **The Supabase CLI is pinned at 2.122.1**, in CI and locally (`npx supabase@2.122.1`).
- **Local Supabase ports are 243xx** (API 24321, database 24322, Mailpit 24324; `supabase/config.toml`), below Linux's ephemeral range (32768–60999), because CI's `supabase start` twice failed on a host port already in use (54322 on #104, 54324 on #123). A local `.env` that still points at 54321 needs the new port.
- **No Docker?** `npm run test:db:local` starts a throwaway Postgres. It runs as the `postgres` user if you're root, and finds the binaries through `pg_config` or `/usr/lib/postgresql/*/bin`.
- **If your sandbox can't reach the Supabase, Resend or Cloudflare APIs,** make hosted changes through a GitHub Actions workflow using secrets Dot enters, or ask her to make them in the dashboard.
- **Playwright pins a Chromium build.** If yours differs, keep an untracked `playwright.local.config.ts` that spreads `./playwright.config` and sets `use.launchOptions.executablePath`, and list it in `.git/info/exclude`.
- **Some sandboxes block Google Fonts,** so screenshots there use fallback fonts.

## Known issues and trade-offs

- **M1 part 2 trade-offs:** cloud saves refuse an older version since PRD v0.76, and other devices pick up changes when the tab comes back into view or gets focus (Realtime arrives with the Crew in M2). Adult and child counts are saved in `planning_data` as the browser already kept them; no children's details are stored. The Supabase client is a separate 219 kB download (57 kB gzipped) fetched only by builds with Supabase settings. `supabase/config.toml`'s local `max_frequency` allows one code request per address a second; the hosted default is longer, so test there before the pilot. Pressing **Send a new code** too soon shows **Too many codes have been sent.**, and each new code cancels the last. The code field accepts 7 characters (to allow a space), so a 7th digit isn't caught before sending; a small follow-up can reject anything but 6 digits.

- **Proposed dates on autosave:** since #117, `write_venture` compares the proposed runs with the database under the Venture's row lock and calls `set_proposed_dates` only when they differ, so unchanged windows keep their identity (#113's check against what the tab last saved is gone).
- **Change the date (PRD v0.57):** if a failed save had in fact reached the database, the old date shown afterwards is sent back on the next save. **Not shared yet** clears on any successful share from this account, including **Invite your Crew**'s, and on opening **Email**, which can't tell whether the mail was sent. A Venture nobody was sent (never shared, no one joined) skips **Let your Crew know**; one shared only with **Copy invite** before M3 part 1 saved no card theme, so it counts as shared only once someone has joined.
- **#49 trade-off:** 9 PM to 6 PM on a single evening saves as a 21-hour Venture ending the next day. The "Ends … the next day." line under the times is the only safeguard. A cutoff would need a PRD decision.
- **Header at 320px:** with **Share** in it, the planner's header is about 7px wider than a 320px screen, so the page can scroll sideways a little. Found December 24; not fixed yet.
- **Card picture caching:** each picture is cached per Cloudflare data center (Cache API), so a card can be drawn a few times; R2 storage would make it once worldwide if pictures pass about 60,000 a month.
- **Fixed-date RSVPs (M4 part 1):** the group link takes **Count me in** or **Can’t make it** on a fixed date until **RSVP by**. A date with no start time takes RSVPs until the end of its first day (PRD v0.64), but **Change the date** still stops at midnight as that day begins, so a start time can't be added that day.
- **CI still names the retired parity gate:** `deploy.yml` fetches full history for it and calls the uploaded screenshots `wildstrom-parity-screenshots`. Harmless; the Build lane owns workflows and can rename them.
- **Reduced motion:** the sync pulse respects it. Bring the remaining transitions in line in M2.
- **Unbuilt pieces:** `.icon-tile` is specified but not built, and the `Icon` component isn't used yet.
- **Wording.** The numbered planning tabs and Shape it have retired. Family profile remains separate. Historic data names and storage keys are retained for compatibility.
- **Geoapify:** its formal terms weren't read. Confirm them before M5 builds the geocoding fallback.
- **Decision kinds:** the plan now has `general`, `stay` and `eat` (`eat` shows **Find a table**, PRD v0.28). Paid links on activities would still need an activity kind.
- **Claude-drafted copy:** **Copy invite**, **More apps**, **Not shared yet**, **Shared**, **Share again**, **Invite to follow**, **[Name] wants to help plan**, **Approve**, **Not now** and **You’re a Collaborator now.** (PRD v0.30), **Only Collaborators can start side plans.** and the exact wording of **Only Collaborators can add ideas.** (PRD v0.31), **+N more** on the Venture card (PRD v0.32), **Get a reminder before [Opt in by]**, **Check in with your Crew**, **Send a reminder**, **Let your Crew know** and the nudge card’s messages (PRD v0.33), **Cancel Venture**, **Cancel this Venture?**, **Keep it**, **[Title] was cancelled.**, **[Side plan] was cancelled because [Venture] was.**, **Cancelled** and the cancel messages (PRD v0.34), **Change the date** and the date-change message (PRD v0.36), **[Planner] invited you to** on the page’s card (PRD v0.38), the early-lock departure message (**This Venture has departed.**), **Don't invite me from this person again**, the M1 part 3 import copy (**Bring your Ventures into your account?**, **Import N Ventures**, **Not now** there, **You can import later from Settings.**, the result lines, **Copy to a GitHub Gist**, **Copy now** and **Connect Gist**), **Add adults and children**, **Log in** on the homepage and the share panel’s **Share** (PRD v0.41), the schedule times (**Add times**, **Times**, **Remove times**, **Morning**, **Afternoon**, **Evening**, **All day**, **No start time**, **No end time**), the sign-in copy (**Email me a code**, **6-digit code**, **Log in**, **Check your email**, **Send a new code**, **Change email**, the wrong-code line, **Back to your draft**, **Back to Settings**, **Go back** and the box lines on the log in screen, **Your account**, **Sign out**, the code email and the signed-in note at launch; **Log in or sign up** is the PRD's), and **Log in or sign up with email** and **or just answer** on the invitation (PRD v0.40; **Give [Planner] your name** is Dot’s), the M2 part 1 profile copy (**What should we call you?**, **Display name**, **Save and continue**, **Return to my Venture**, **Return to invitation**, **Use another account** and the guidance line come from Dot's December 13 brief; **Add a photo (optional)**, **Change photo**, **Remove photo**, **Continue**, **Change name or photo**, **Add your name and photo**, **Signing you in…** and the photo and name errors are Claude's), the M2 part 2 proposed-dates copy (**How long? (optional)**, **Which dates could work?**, **Nights**, **Number of nights**, **night**/**nights**, **Tap the first and last day of a range.**, **Starts [date]. Tap the last day.**, **Tap a proposed day to strike it out, or tap two more days to add a range.**, **Cancel**, **Remove**, **N days**, **Your Crew answers by this time.**, **Propose at least one day.**, **Proposed dates can span at most 92 days. These span N.**, **For [length], propose at least N days in a row.**, **Close adults and children**, the headcount hint, **Change proposed dates** and **Save proposed dates**), the one-day board line **Your ideas will follow the date you choose.** and **Opting in has closed.** (PRD v0.42), **Decide which dates** (PRD v0.43), the **Max crew opt-ins** hint and **Up to N people can opt in.** (M2 part 3), the M2 part 4 invitation copy (**You’re invited to**, **Pick your dates by [Opt in by]** on the page, **Send my answer**, **Save my answer**, **Responding as [name]**, **Manage my response**, the name-in-use hint, **Add your name so the Planner knows who answered.**, the calendar hint lines, **Available every day**’s placement, the departure reasons and **Ask [Planner] if there’s still room.**, **This invitation isn’t available**, the **Copy invite** message, **Invite copied. Paste it into your group chat.** and **Log in to share a group link.**), the M2 part 5 **Who** copy (**Your planning headcount is N.**, the limit hint, **Remove from Crew**'s confirmation, **Keep**, the answer summaries such as **Every day works**, **No one has answered yet.**, the closing line on **Who**, **Who can make each day**, **N answers so far.**, **See who**, the counts legend and the removed-answer line on the invitation), the M3 part 1 share copy (the **RSVP by** hint, **Pick a day from [date] to [date].**, **Your Crew can respond until it starts, [date].**, **Copy this invite** and its hint for a blocked clipboard, and the fixed-date share message), the Venture card's **FROM [NAME]** label and **Venture card preview** description (M3 part 2), the link preview's image description (**Venture card: [Title]**), and **You’re invited to [Title].** in its line when there is neither a date nor a deadline (PRD v0.54; Dot chose v0.58's **Pick your dates by [Opt in by].** and **[dates]. RSVP by [RSVP by].**), the fixed-date RSVP copy on **Who** (**[Name] · Can’t make it** and **N going · N can’t make it**) and **RSVPs have closed.** for a tab left open past **RSVP by** (M4 part 1), **Venture note** and **Close note** (PRD v0.50), the change-the-date copy (PRD v0.57: **Change the date** on the cover, **Now [dates]. Pick the new date on the calendar.**, **Was [dates]**, **N people have answered. When you save, everyone is asked to RSVP again.**, **Save new date**, **Pick the new date.**, **Pick the first and last day.**, **The date can’t change once the Venture has started.**, **Your change didn’t save. Check your connection and try again.**, **The new date is saved. Your Crew won’t see it until you share it.**, **Your new dates are saved. Your Crew won’t see them until you share.**, **New date · Not shared yet**, **New dates · Not shared yet** and the proposed-dates message **[Title] has new dates to choose from. Pick the ones that work for you by [Opt in by].**), the shared calendar's **Show more months** and **Show earlier months** (PRD v0.55), the Crew legend's **Proposed** and **You can make it**, the counts legend's **Fewer to more of your Crew** and **The small number is how many people can make that day**, and **Remove [dates]** as the name of a proposed run's ✕ button (PRD v0.53), the D5 stretch summaries (**4 for all 3 days · 1 for Saturday only**, **N for part**), and M4 part 2's **Best stretches**, **Best days**, **N for both days**, **N can make it**, **No answer yet** on a pill, and the invitation's **Saved. [Planner] can see your answer.**, **…can see you’re in.** and **…can see you can’t make it.** (PRD v0.60), and M4 part 3's **The date is set.** / **The dates are set.** on the card, the email's **The dates are set for [Title]: …**, **Locking closes voting. …**, **No one has answered yet, so people can still join from your link and RSVP to this date.**, **N yet to RSVP**, **While voting: …**, **Already answered? …** and **[Planner] locked the date, so your new days weren’t saved. Can you make it?** (PRD v0.61), and PRD v0.63's **Your pick**, the calendar hints, **works for all N** and **Share with your Crew**, and PRD v0.65's **RSVPs closed before you answered. Ask [Planner] to let you back in.**, **[Planner] let you back in. You can answer until it starts.**, **Let them know: their link works again until the Venture starts.**, **N didn’t respond** and the two refusals of **Let back in**, and PRD v0.67's **This Venture is full.**, **The only spot is filled.**, **Want in? Log in or sign up, and we’ll ask [Planner] for a spot.**, **Ask for a spot**, **[Planner] has been notified.** (Dot’s idea, Claude’s wording), **Email me if there’s room**, **Don’t email me**, the two emails, **You asked for a spot.**, **There’s room for you.**, **[Name] asked to join.**, **Make room**, **Take back the spot**, **This is your Venture.** and the lines under them, and PRD v0.68's **Want back in?**, **Ask to come back**, **Email me if I’m back in**, **[Name] missed RSVP by and asked to come back.**, **[Name] is back in.**, **The answer will also show on your ifcancan home page.**, the lines on **Home** with **Review** and **Answer**, and the two emails, and PRD v0.76's two notices with **Got it** and **Your last change wasn’t saved. Review it, then sign out again.**, and PRD v0.89's **You missed the RSVP.**, **RSVPs closed [day].**, **You asked to join.**, **You asked to come back.**, **Check back here or on your ifcancan home page for the answer.**, **The date isn’t set yet.** and the line under it, **Ask to join**, **Email me if I’m in**, **Joining closed when it started.**, **Let in**, **You let [Name] in.**, **[Planner] let you in. You can answer until it starts.**, **You can change your answer until it starts.**, **Set a deadline for picking dates.** and **Time left to pick dates** (**Pick your dates by** and the locked-in sentence are Dot’s), and PRD v0.92's **Add a photo**, **Photo**, **Change photo**, **Move**, **Remove photo**, **Save photo**, “Anyone with the link can see this photo. Please leave out children and home addresses.”, **Remove this photo? Your card goes back to the waves.** and its error lines, and PRD v0.93's cancel messages, **You’ll still need to cancel your bookings**, **Past and cancelled** and **Copy message**, are Claude's wording (**Who can make it?** is Dot's), merged without changes. So is D5's 92-day limit on a proposal. Dot may revise them.

## Keeping this file current

- **Update it in the same PR whenever status changes:** what merged, what's next, what's waiting on Dot, which decisions are open, and the test baseline. Change the *Last updated* line.
- **Keep it public-safe:** no secrets, tokens, contact details, costs, revenue figures, or business and naming discussions.
- **Keep it short:** link to the plan and the PRD instead of copying them.
- **Before your context runs out:** when it's about 80% full, or as soon as you've had to summarize earlier work, update this file, and the PRD for any decision made, with what the next agent needs: changes, decisions and where you stopped. Pushing still needs Dot's approval.
