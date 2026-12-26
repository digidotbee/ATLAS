# Venture saves and Crew responses

The four store fixes share one account-specific coordinator in `src/state/useCloudVentures.ts`. Keep the provider’s public actions stable. Browser storage, Gist sync and the visible design retain their existing contracts.

## Integration order

1. **Sign-out** — A pending write previously disappeared from the dirty set before it finished. All flush callers now await one drain. A new edit during an active write queues another revision. A failed write stays queued and prevents sign-out. Session changes detach old work. See `store.signout.test.tsx`.
2. **Refresh** — A list could return while an edit was saving, or after it finished. Take a snapshot of settled object identities at read start. Keep rows that changed since then, and skip background reads during writes. Retain the failed-save warning. See `store.refresh.test.tsx`.
3. **Launch** — A response containing only older IDs could drop a launch. Retain locally added rows missing from the list and ignore superseded reads. Subsequent clean reads can still reflect a deletion on another device. Ignore a launch result from a departed account. See `store.launch.test.tsx`.
4. **Delete** — A failed optimistic deletion used to reload the stale server copy. Restore the retained item in place and queue any outstanding edit again. Hide pending deletions from list results and await rollback before finishing sign-out. See `store.delete.test.tsx`.
5. **Availability** — The form previously treated a closed vote like a saved edit. Keep draft and confirmed dates distinct. Only joined or updated advances the confirmed response. Restore the saved days and explain when changes close. See `InvitePage.test.tsx`.
6. **RSVP deadline** — A prior valid value could mask an invalid or empty date. Validate the visible day for the card, share menu and outgoing settings. Invalidate open sharing controls on change. See `InviteCrew.test.tsx`.

Items 5 and 6 can be reviewed independently. The four store changes and the hook extraction must ship together. No migration, dependency, stylesheet or route changes are required.

## Verification

Run `npm run typecheck`, `npm test`, `npm run check:design`, `npm run build` and `npm run test:e2e` in a checkout with the historical WILDSTROM baseline commit available. Run `npm run test:db:local` with PostgreSQL and `npm run test:e2e:cloud` with the local Supabase stack and Mailpit running.

The client tests control request completion order with the fake repository. Their scope is the current browser session. Since PRD v0.76 the database refuses a save made from an older version (see the handoff's *Older tabs can't overwrite*). They do not guarantee delivery if a browser process is terminated.
