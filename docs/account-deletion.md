# Account deletion

**Status: policy approved by Dot, December 29, 2026 (D14, PRD v0.96). Nothing here is built.** Stories [CREW-14](user-stories.md#crew-14) and [CREW-15](user-stories.md#crew-15). Where this guide and the [PRD](prd.md#deleting-an-account) disagree, the PRD wins. Before any code: Dot approves a short technical design and the mockups.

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

- **Before:** any failure changes nothing, and the person can choose **Keep it**.
- **After:** it can't be undone. The person is signed out everywhere, and the rest finishes without them. If it isn't finished in 24 hours, Dot is alerted.

The screen says the request was accepted, then that the account is deleted once that's true. ifcancan sends no email about it, because the address is being erased **(Claude)**.

## Two clocks for a cancelled Venture

| Case | What the link shows | How long |
| --- | --- | --- |
| Cancelled, and the Planner keeps their account | **[Title] was cancelled.** with its dates and the Planner's first name (D22) | Until the Venture is deleted: 90 days after its original last day, once the cleanup job exists. With no date set, 90 days after it was cancelled **(Claude)** |
| Cancelled, and the Planner deletes their account | **This Venture was cancelled.** and nothing else | Until its original last day ends. With no date set, 30 days after the account deletion is accepted **(Claude)** |
| Already over when the account is deleted | **This invitation isn’t available** | No notice, because nobody is still planning to go |

Deleting the account always wins over the 90 days. A calendar feed ([CREW-11](user-stories.md#crew-11)) goes empty as soon as the deletion is accepted, because "Cancelled: [Title]" would keep the title **(Claude)**. It stays empty for as long as the notice lasts.

A side plan (M8) belongs to its own Planner. It stays, cancelled, and reads **[Side plan] was cancelled.** without the main Venture's title.

## Guests

A guest has no account, so their private link is the only proof an answer is theirs.

- **With the link,** or in the browser that answered: **Delete my answer** removes their name, availability, RSVP and private links, and frees the spot. It works after a lock, after a cancel and after the Venture is over. It deletes only the entry that link opens, so two people named Maya never affect each other.
- **Without the link:** they write to the privacy address with their name and the Venture. A name isn't proof, so the Planner confirms which entry is theirs before anything is deleted **(Claude)**. The answer goes out within 30 days, like other requests in the privacy policy.
- **An answer never linked to an account** isn't found when that account is deleted. The confirmation says so.

**Remove from Crew** isn't deletion: it hides the entry and stops its link, but keeps the name and answers until the Venture is deleted. Account deletion and **Delete my answer** erase them.

## What we can't erase at once

Checked December 28–29, 2026, against each provider's own pages. What isn't on a page is marked unconfirmed.

| Where | What stays, and for how long |
| --- | --- |
| Database backups | Supabase Pro keeps daily backups for 7 days ([docs](https://supabase.com/docs/guides/platform/backups)). On the Free plan, which staging uses, the page names no backups. Deleted files aren't in database backups and don't come back with one. |
| Access tokens | One already issued lasts until it expires, 1 hour by default ([docs](https://supabase.com/docs/guides/auth/sessions)). Our server has to refuse it sooner. |
| Emails sent through Resend | 30 days on the Free, Pro and Scale plans ([pricing](https://resend.com/pricing)). Copies in someone's inbox are theirs. |
| Sign-in and server logs at Supabase and Cloudflare | How long each is kept on our plans is **unconfirmed**. |
| Pictures in Cloudflare's cache | The Worker controls what it serves, but deleting a cached file clears one data center only ([docs](https://developers.cloudflare.com/workers/runtime-apis/cache/)). |
| Copies outside ifcancan | Chat messages and their previews, screenshots, printed plans, downloaded calendar files and backups, and a GitHub Gist. We can't reach these. |
| Words other people typed | A Planner may have written someone's name or address in a title, note or plan item. Nothing marks it as theirs, so it's removed on request. |

**The restore list.** A restored backup would bring back a deleted account. To delete it again, we must remember which accounts were deleted. Keep each one's scrambled account ID and the date, outside the database being backed up, only until the last backup that could hold the account has expired **(Claude)**. No email, name or Venture. This is the one exception to point 1.

## Where a person's information is today

Read from the code at `93fe37b`. The technical design covers every row.

| Where | What | Today when the account is deleted |
| --- | --- | --- |
| Supabase Auth | Email, sign-ins, sessions | Goes, but a current access token still works |
| `profiles` | Name, photo reference | Goes with the account |
| `ventures`, `candidate_windows` | Everything they planned, and through it each Crew's entries | Goes with the account |
| `memberships` | Name and answers in other Crews | **Stays.** Only the link to the account is cleared |
| `private_access`, `availability`, `availability_days`, `crew_ideas` | Private links, days, ideas | **Stays** with the membership |
| `spot_requests` | Requests to join or come back | Goes with the account |
| `planning_data` in other Ventures | An added idea's words, under the idea's own ID | Stays, with no name on it |
| `profile-photos`, `venture-photos` | Framed and whole photos | **Stays, and blocks the deletion:** Supabase refuses to delete an account that owns files ([docs](https://supabase.com/docs/guides/auth/managing-user-data)) |
| Cloudflare's cache | Card pictures and photos | **A card with no photo is served from the cache for up to a year without asking the database** (`cardImage` in `src/worker/invite.ts`). One with a photo is checked first |
| This browser | Private links, drafts, packed checks, sign-in | Stays until cleared. Clear what belongs to the account; other devices clear when next opened |
| Email queue in the database (`pg_net`) | A spot email's address and text | Cleared by the extension on its own schedule (**unconfirmed**) |
| Usage events | Nothing yet: D15 isn't built | Design them so point 8 holds from the start |

One database test has to change with the build: `supabase/tests/sql/cancel_venture.sql` expects Kai's name to remain in a cancelled Venture after Kai's account is deleted.
