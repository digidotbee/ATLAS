# Account deletion

**Status: the policy (D14, PRD v0.96), the [design](#how-its-built) and the screens are approved by Dot, December 29, 2026.** Both halves are built: the server's (PRD v0.97) and the screens (PRD v0.99). Stories [CREW-14](user-stories.md#crew-14) and [CREW-15](user-stories.md#crew-15). Where this guide and the [PRD](prd.md#deleting-an-account) disagree, the PRD wins.

**All eleven points come before the R1 pilot** (Dot, December 29, 2026), over Claude's recommendation to build the core first. The parts about usage records (D15) and shared claims and votes (M5) apply when those features are built.

Lines marked **(Claude)** fill a gap in the policy and are Dot's to change.

## The policy and how to check it

Each row is one of Dot's eleven points. A point is met when every check passes.

| # | Policy | Checks |
| --- | --- | --- |
| 1 | Delete the person's email, name, sign-in, photos and the personal records tied to them. | After completion, a search of every table and bucket for the account's ID and email finds nothing, except the restore list in point 10. Signing up again with the same email starts empty: no Ventures, answers, name or photo. |
| 2 | Active Ventures are cancelled first, one at a time or all together, with a warning about outside bookings. Telling the Crew is the Planner's choice. | An active Venture is launched, not cancelled and not over, the same test as **Cancel Venture**. The server refuses to delete the account while one exists. With 20 active Ventures, one confirmation cancels all 20. If any fail, those are named and the rest stay cancelled. Everything marked **Booked** is listed by Venture before the confirmation. **Let your Crew know** is offered before the account is deleted, and skipping it blocks nothing. |
| 3 | Every Venture they planned is deleted: past, cancelled and never launched. | No row or file for any of them remains. Everyone else's Ventures are the same before and after, apart from this person's own entries. |
| 4 | A link to a cancelled Venture shows a bare notice until its original last day ends, or for 30 days if no date was set. | The link reads **This Venture was cancelled.** with no title, dates, name, photo or plan, and so does its chat preview. The stored notice holds only scrambled links and the moment it ends. After that moment the link says **This invitation isn’t available**, and the notice is deleted within a day **(Claude)**. |
| 5 | In other people's Ventures, delete their entry, availability, RSVP, permissions, requests, private links and ideas not in the plan. Free the spot and anything they claimed. | No entry tied to the account remains, whether active, removed or lapsed. Its private links stop working. **Spots filled** drops by one for each active entry. A spot held for them is released as **Take back the spot** does. Once claims are shared (M5), the units they claimed are free again. Works in a cancelled Venture too. |
| 6 | What the group decided stays, without the person's name on it. | An idea the Planner added to the plan stays, with no link to its author. One still waiting or set aside is gone. Votes and names behind support counts (M5) go. |
| 7 | A guest can delete their own answer from their private link. Someone who lost the link has another way to ask. | See [Guests](#guests). |
| 8 | Remove the person from usage records. Keep only totals. | No event carries their account, member or Venture IDs. Kept totals cover the whole pilot by week, never one Venture or person **(Claude)**. |
| 9 | Confirm it's them, cut off access at once, finish the cleanup reliably, and check it finished. | A new 6-digit code to the account's email, entered in the last 10 minutes **(Claude)**. It works for people who use Google too. Once accepted, every request from any device is refused, including one with an unexpired access token. A double tap makes one request. Cleanup that stops partway starts again by itself. Nothing says it's finished until the checks in points 1, 3 and 5 pass. |
| 10 | Say plainly what can't be erased at once. | [What we can't erase at once](#what-we-cant-erase-at-once) and the privacy policy list each one. Restoring a backup deletes these accounts again before anyone can use it. |
| 11 | Handing a Venture to someone else, and keeping memories, wait until after R1. | Neither is offered. The terms say a Planner's Ventures go with their account. |

**Aim: finished in active systems within 24 hours of acceptance.** It's a target to test, not a promise. It stays out of the privacy policy until tests show it holds.

## Before and after "accepted"

CREW-14 used to say a failed delete changes nothing. That holds only until the server accepts the request.

- **Before:** any failure changes nothing, and the person can choose **Keep my account**.
- **After:** it can't be undone. The person is signed out everywhere, and the rest finishes without them. If it isn't finished in 24 hours, Dot is alerted.

The screen says the request was accepted, then that the account is deleted once that's true. ifcancan sends no email about it, because the address is being erased **(Claude)**.

## Two clocks for a cancelled Venture

| Case | What the link shows | How long |
| --- | --- | --- |
| Cancelled, and the Planner keeps their account | **[Title] was cancelled.** with its dates and the Planner's first name (D22) | Until the Venture is deleted: 90 days after its original last day, once the cleanup job exists. With no date set, 90 days after it was cancelled **(Claude)** |
| Cancelled, and the Planner deletes their account | **This Venture was cancelled.** and nothing else | Until its original last day ends. With no date set, 30 days after the account deletion is accepted **(Claude)** |
| Already over when the account is deleted | **This invitation isn’t available** | No notice, because nobody is still planning to go |

Deleting the account always wins over the 90 days. A calendar feed ([CREW-11](user-stories.md#crew-11)) goes empty as soon as the deletion is accepted, because "Cancelled: [Title]" would keep the title **(Claude)**. It stays empty. The Planner’s own calendar addresses (`calendar_feeds`) are deleted with their Ventures.

A side plan (M8) belongs to its own Planner. It stays, cancelled, and reads **[Side plan] was cancelled.** without the main Venture's title.

## Guests

A guest has no account, so their private link is the only proof an answer is theirs.

- **With the link,** or in the browser that answered: **Delete my answer** removes their name, availability, RSVP and private links, and frees the spot. It works after a lock, after a cancel and after the Venture is over. It deletes only the entry that link opens, so two people named Maya never affect each other.
- **Without the link:** they write to the privacy address with their name and the Venture. A name isn't proof, so the Planner confirms which entry is theirs before anything is deleted **(Claude)**. The answer goes out within 30 days, like other requests in the privacy policy.
- **An answer never linked to an account** isn't found when that account is deleted. The confirmation says so, and offers the ones this browser holds a private link for, not ticked, to delete at the same time (Dot, December 29, 2026).

**Remove from Crew** isn't deletion: it hides the entry and stops its link, but keeps the name and answers until the Venture is deleted. Account deletion and **Delete my answer** erase them.

## What we can't erase at once

Checked December 28–29, 2026, against each provider's own pages. What isn't on a page is marked unconfirmed.

| Where | What stays, and for how long |
| --- | --- |
| Database backups | Supabase Pro keeps daily backups for 7 days ([docs](https://supabase.com/docs/guides/platform/backups)). On the Free plan, which staging uses, the page names no backups. Deleted files aren't in database backups and don't come back with one. |
| Access tokens | One already issued lasts until it expires, 1 hour by default ([docs](https://supabase.com/docs/guides/auth/sessions)). Our server has to refuse it sooner. |
| Emails sent through Resend | 30 days on the Free, Pro and Scale plans ([pricing](https://resend.com/pricing)). Copies in someone's inbox are theirs. |
| Sign-in and server logs at Supabase and Cloudflare | How long each is kept on our plans is **unconfirmed**. |
| Photos already signed for | A photo’s temporary address works until the file is deleted, normally within a minute or two of acceptance. On Supabase Pro its own cache can keep it up to 60 seconds more ([docs](https://supabase.com/docs/guides/storage/cdn/smart-cdn)). A browser that has shown the photo may keep its copy |
| Pictures in Cloudflare's cache | The Worker controls what it serves, but deleting a cached file clears one data center only ([docs](https://developers.cloudflare.com/workers/runtime-apis/cache/)). |
| Copies outside ifcancan | Chat messages and their previews, screenshots, printed plans, downloaded calendar files and backups, and a GitHub Gist. We can't reach these. |
| Words other people typed | A Planner may have written someone's name or address in a title, note or plan item. Nothing marks it as theirs, so it's removed on request. |

**The restore list.** A restored backup would bring back a deleted account. To delete it again, we must remember which accounts were deleted. Keep each one's scrambled ID and whether it was an account or a guest's answer, outside the database being backed up, for 8 days: Supabase Pro's 7 days of backups and one more. A longer backup setting needs a longer list (`RESTORE_LIST_SECONDS`). No email, name or Venture. This is the one exception to point 1.

## Where a person's information is today

Read from the code at `93fe37b`, before the server's half was built. **Once deleted** is what that half does, as the tests show.

| Where | What | Once deleted |
| --- | --- | --- |
| Supabase Auth | Email, sign-ins, sessions | Sessions go at once, the sign-in when the files are gone. A current access token is refused by the database and by Storage |
| `auth.audit_log_entries` | Supabase's record of sign-ins, which holds the email and ID | Goes with the sign-in. Found December 29, 2026: deleting the account alone leaves it |
| `profiles` | Name, photo reference | Goes with the account |
| `ventures`, `candidate_windows` | Everything they planned, and through it each Crew's entries | Goes with the account |
| `memberships` | Name and answers in other Crews | Goes, whether active, removed or lapsed |
| `private_access`, `availability`, `availability_days`, `crew_ideas` | Private links, days, ideas | Goes with the membership |
| `spot_requests` | Requests to join or come back | Goes. A spot held for them is given up as **Take back the spot** does |
| `planning_data` in other Ventures | An added idea's words, under the idea's own ID | Stays, with no name on it |
| `profile-photos`, `venture-photos` | Framed and whole photos | Deleted through the Storage API before the sign-in. Supabase's page says an account that owns files can't be deleted ([docs](https://supabase.com/docs/guides/auth/managing-user-data)); on the local stack it could, and left the files behind with no owner, so the order matters either way |
| Cloudflare's cache | Card pictures and photos | The Worker asks the database before it serves any card picture, and keeps a copy for a day instead of a year (`cardImage` in `src/worker/invite.ts`). A browser or chat app that already has a picture keeps its own |
| This browser | Private links, drafts, packed checks, sign-in | Stays until cleared. Clear what belongs to the account; other devices clear when next opened |
| Email queue in the database (`pg_net`) | A spot email's address and text | Gone from the queue as soon as it’s sent (tested on the local stack, December 31, 2026). The extension keeps Resend’s answer for 6 hours, which has no address |
| Usage events | Nothing yet: D15 isn't built | Design them so point 8 holds from the start |

## How it's built

Dot approved this and the two pull requests on December 29, 2026: the server's half first, with no visible button, then the screens.

1. **Accepting is one transaction** (`delete_account` in `20261229040000_account_deletion.sql`). It needs a code entered after `start_deletion`, within 10 minutes; Supabase records that in the login itself, so a code from logging in, or Google, doesn't count. It refuses while a Venture is active and names them. Then it leaves the bare notices, deletes the person's rows and ends their sessions. If any of it fails, nothing changed.
2. **The door.** `check_request` runs before every request for data (`pgrst.db_pre_request` on the `authenticator` role) and answers 401 for an account that's being deleted or gone. Storage doesn't run it, so a restrictive policy on `storage.objects` asks the same. **A new way in that skips both, such as Realtime, must ask `account_open()` too.**
3. **The cleanup Worker** (`src/cleanup/`, `wrangler.cleanup.jsonc`) runs every minute and has no address. It holds its own Supabase secret key, so it's kept apart from the public Worker. For each deletion it writes the restore list, deletes the files, then calls `finish_deletion`, which deletes the sign-in and its history and looks for what's left in every table that points at an account. Only when nothing is left does the page's receipt say done. A run that's cut off is picked up by the next.
4. **Late work.** After 15 minutes the page is told it's late. After 24 hours the Worker writes to its log and emails Dot, at most once a day, with how many and how long and never who. If the Worker can't reach the database for an hour, as when its key is wrong, nothing can say what's late, so it emails Dot about that instead **(Claude)**.

**Different from the approved design:** the design deleted the sign-in through Supabase's admin API. It's done in the database instead, so the sign-in, its history and the last check succeed or fail together. The migration stops and changes nothing if its role may not delete from the auth tables. Hosted Supabase allows it: the migration ran on `orivoir-staging` on December 29, 2026.

**The screens** (PRD v0.99; `DeleteAccount.tsx`, `DeleteAnswer.tsx`, `AccountDeleted.tsx`, `useDeletion.ts`) came with `20261229050000_open_account_deletion.sql`, which grants `start_deletion` and `delete_account` to people who are logged in, and `deletion_status` and `delete_answer` to anyone. It adds `deletion_summary`, which counts the Ventures and Crews and says which private links in this browser belong to no account. Run it only once the cleanup Worker has its key: without it, an accepted deletion never finishes.

- **The receipt** stays in the tab, so a reload still says where the deletion stands. If the answer to **Delete account** is lost, the page asks about its receipt before it says nothing was deleted. A second try uses the same receipt and doesn't need another code.
- **This browser** drops the account's private links, the draft and its photo (PRD v0.104), the import answer, and packed checks, dismissed nudges and the Planner's calendar address for Ventures they planned. Guest answers that weren't chosen stay. Another device signs out at its next request (`accountDeleted` in `repo.ts`), but keeps its packed checks, which are IDs and counts.

**Tests:** `supabase/tests/sql/account_deletion.sql` has the rules and searches every table for the ID and email. `e2e-cloud/deletion.spec.ts` runs the real Worker against real sign-ins and files. `src/cleanup/index.test.ts` covers failures. Never test a deletion on `orivoir-staging`: it runs the live site.

**To close it again,** run `supabase/rollback/20261229050000_open_account_deletion.sql`: nobody can start a deletion, and those already accepted still finish.

**To take it out:** after that, `supabase/rollback/20261229040000_account_deletion.sql` puts the database back as it was. It refuses while a deletion is unfinished. Turn the Worker off first.

### Checked before the pilot

December 31, 2026, at `81503e6`, with made-up accounts on a local Supabase and both Workers in Cloudflare's local runtime. Each row is one of the policy's points.

| # | Result |
| --- | --- |
| 1 | Passed. Whole rows of all 67 tables in every schema, and the storage disk, hold no ID, email, Google ID, title, link or file. The same email signs up again to nothing |
| 2 | Passed. One tap cancelled 19 of 20 in a browser, named the one made to fail, and a second tap cancelled it. **Booked** came first |
| 3 | Passed. Someone else's Ventures, entries and profile were identical before and after |
| 4 | Passed, on the page, in the chat preview, for the card picture and for a calendar. Old picture addresses give the bare picture |
| 5, 6 | Passed, except shared claims and votes, which arrive with M5 |
| 7 | Passed after a lock, a cancel and the end, with two people of the same name. Writing in without the link is a person's job and wasn't tested |
| 8 | **Not yet:** waits for the usage events table (D15) |
| 9 | Passed, for a Google login too. A dropped request changed nothing and needed no second code |
| 10 | Passed. A copy of the database's files taken before the deletion was put back, and the restore list cleared the account and three guests' answers in one run |
| 11 | Passed: neither is offered, and the terms say so |

**Timing.** Accepting took under 0.1 seconds and one run of the Worker under 0.2, so the wait is mostly for the next minute's run. That's on one machine with small accounts. No deletion has run on hosted Supabase and Cloudflare, so the privacy policy should promise no time. Delete one made-up account on production before its first link goes out.

### Setting up the cleanup Worker

Dot does this once for each environment, before its database gets the screens' migration.

1. In Supabase, create a secret key used only for this (**Settings → API Keys**).
2. In GitHub, set the repository variable `ORIVOIR_CLEANUP` to `on`, then run the deploy again. It creates `orivoir-cleanup` and its restore list. The deploy token may need permission for Workers KV (**unconfirmed**).
3. In Cloudflare, add three secrets to `orivoir-cleanup`: `SUPABASE_SECRET_KEY`, `ALERT_FROM`, an address on a domain set up for sending, and `ALERT_TO`, an address Cloudflare has verified ([docs](https://developers.cloudflare.com/email-service/configuration/send-bindings/)). Until the key is there, each run does nothing.

**The alert's addresses.** `ALERT_FROM` needs its domain added under **Compute → Email Service → Email Sending**, which puts its records on `cf-bounce` and leaves Email Routing's and Resend's alone ([docs](https://developers.cloudflare.com/email-service/configuration/domains/)). Set it up once, on ifcancan.app after the move. Add the domain's own DMARC record first: Cloudflare adds a strict one (`p=reject`) if there is none. `ALERT_TO` is the inbox itself, not an address that forwards to it. Sending to a verified address is free ([pricing](https://developers.cloudflare.com/email-service/platform/pricing/)).

**When the Worker moves to another project,** change its address and its key together. A key from the old project is refused, and any deletion accepted there that hasn't finished stays unfinished, so check that `select public.deletion_jobs();` returns `[]` on the old one first.

**To see an alert arrive,** on a new project before anyone uses it:

1. Run `revoke execute on function public.finish_deletion(uuid) from service_role; insert into public.deletions (kind, subject, accepted_at) values ('answer', gen_random_uuid(), now() - interval '25 hours');`. The email comes within a minute or two.
2. Run `grant execute on function public.finish_deletion(uuid) to service_role;`. The next run clears it.

### After restoring a backup

1. Keep the site closed: people must not reach the restored database yet.
2. In Cloudflare, copy the 64-character names in the restore list (KV), leaving out `alerted` and `unreached`.
3. In the restored database, run `select public.delete_again(array['…', '…']);`. It returns how many it found and deletes their rows again.
4. Let the cleanup Worker run until `select public.deletion_jobs();` returns `[]`. Then open the site.
