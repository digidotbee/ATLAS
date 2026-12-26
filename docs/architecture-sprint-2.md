# Architecture sprint 2

The planner and the invitation page keep their current visual design. The next design pass can change screen components without taking ownership of writes, response confirmation or date and budget calculations.

## What must stay true

**A Venture and its proposed dates save together.** Launch and autosave used to send two independent writes. A failure between them could leave a new title or schedule paired with the old dates. The client now sends one `write_venture` request. The function uses the caller's permissions, writes only planner-editable fields and compares the proposed runs with the database while holding the Venture row lock. It calls the existing date validator when the runs differ. A rejected range rolls back both changes. Repeating a launch with the same ID returns the saved Venture and leaves its proposal alone. See [LAUNCH-03](user-stories.md#launch-03) and [LAUNCH-05](user-stories.md#launch-05).

**Sharing waits for the version the planner reviewed.** The share action submits the deadline and card preferences through the existing save queue, which includes pending capacity edits. A failed save, a newer revision or an account switch blocks sharing. Editing the invitation or closing the panel cancels a pending share attempt. If the phone requires another tap after the wait, the existing menu offers More apps, Copy invite and Email. Canceling the phone sheet stays a cancellation. See [LAUNCH-06](user-stories.md#launch-06) and [CREW-07](user-stories.md#crew-07).

**A late response cannot undo a newer decision.** Session restoration yields to a newer sign-in. Profile reads cannot replace a newer successful save. Account changes invalidate former profile and import operations. Gist disconnect invalidates an outstanding connection attempt. Choosing the local copy during a Gist conflict preserves edits made while the upload is pending.

## Where to make changes

| Concern | Owner | Responsibility |
| --- | --- | --- |
| Store composition | `src/state/store.tsx`, `storeTypes.ts` | Expose the four existing contexts and their combined interface. |
| Account and cloud writes | `useAccount.ts`, `useCloudVentures.ts`, `src/cloud/repo.ts` | Own session transitions, the save queue and the database request respectively. |
| Browser copies | `useLocalData.ts`, `useVentureImports.ts`, `useGistSync.ts` | Isolate local persistence, import confirmation and Gist conflict handling. |
| Launch | `src/domain/newTrip.ts` | Convert a validated draft with its stable launch ID. The wizard owns navigation. |
| Crew responses | `src/ui/useInvitationResponse.ts` | Keep drafts separate from confirmed responses and scope request keys to an invitation. |
| Plan Board | `src/domain/boardSchedule.ts`, `src/ui/useBoardControls.ts` | Group days and overflow separately from disclosure, focus and announcements. |
| Everything that expands | `src/ui/Reveal.tsx`, `src/wildstrom/reveal.css` | Open and close every expanding part the same way, new ones included ([design system §10](design-system.md#10-motion)). |
| Budget | `src/domain/budget.ts`, `budgetDisplay.ts` | Keep calculations independent of currency formatting and labels. |
| Venture cards | `src/domain/ventureCard.ts`, `src/domain/card/` | Keep the shared planner and Worker interface. Separate fields, text measurement, layout and SVG drawing. |

## Checks and rollout

1. Run `npm run typecheck`, `npm test`, `npm run check:design`, `npm run build` and `npm run test:e2e`. The visual tests need the historical WILDSTROM baseline.
2. Run `npm run test:db:local` against disposable PostgreSQL. The new SQL tests cover rollback, retry, computed budget, the group link, unchanged window identity and date removal. Run `npm run test:e2e:cloud` with a migrated local Supabase stack and Mailpit before release.
3. Apply [the additive migration](../supabase/migrations/20261221230000_atomic_venture_write.sql) to the target database **before deploying the new client**. Confirm the API exposes `write_venture` to signed-in planners. Keep `set_proposed_dates` for existing clients and the new function. A client rollback can leave the migration in place.
4. Check a fixed date and multiple proposed ranges across two browser sessions. On a real phone, try a slow save, a failed save followed by retry, and a canceled native share. Check a fresh link because a messaging app may cache an older preview.

This change preserves the [earlier save and response protections](save-and-invitation-fixes.md). Since PRD v0.76, an edit made from an older version is refused rather than merged. It does not guarantee delivery after the browser process terminates.
