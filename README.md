# ifcancan

Plan a dinner, a day out or a longer trip. A Planner can build the entire itinerary, ask a question when a choice is open, and keep one list of supplies for the Venture.

Picking up the build? Start with the [handoff](docs/handoff.md).

The [living PRD](docs/prd.md) records the product decisions. The [user stories](docs/user-stories.md) define the acceptance criteria. The [implementation plan](docs/implementation-plan.md) sets the build order.

For the agreed creation wizard and the four MVP roles, see [Venture launch](docs/venture-launch.md). Sharing invitations, joining, Date Lock-In and **RSVP by** are specified in [Crew invitations](docs/crew-invitations.md). UI tokens and components are in [the ifcancan design system](docs/design-system.md).

The live site is [ifcancan.app](https://ifcancan.app). [GitHub Pages](https://digidotbee.github.io/ATLAS/) serves a browser-only copy with no accounts.

## How it works

1. Start with a place or a vibe. Choose a fixed date or propose dates, set the planning headcount, then set or skip a budget and launch.
2. Both schedules open the [Plan Board](docs/plan-board.md). Use **Review dates** while the schedule is open. Plan on a day or for the **Whole Venture**.
3. Choose **+ Add to the Venture**. Type an answer and **Lock it in** to add it immediately. To leave the choice open, use **Save as a question**.
4. For a potluck, pick **Food → Potluck**. Use **What to bring** for dishes, shared gear or things each person needs. **My list** keeps packed checkmarks on this device.
5. **Invite your Crew** shares one link in the group chat. Friends pick dates or RSVP without an account, then see the plan. With an account, they can also help plan.
6. **Edit Venture** opens details on the board, and **Cancel Venture**. The budget pill opens costs and the target. Find **Print one-sheet** in the Venture actions menu.

Votes on ideas, shared supply claims, plan comparison, the shared budget and side plans remain in the [implementation plan](docs/implementation-plan.md).

## Saving

- Browser-only builds save Ventures on this site in this browser. Settings offers a JSON backup and optional private Gist sync.
- Account-enabled builds use email-code sign-in. The Planner can import browser Ventures into the account. Imported briefs stay private drafts, and a connected Gist is export-only in this mode. See the [build history](docs/archive/build-history.md#m1-part-3-as-built).
- Packed checkmarks stay outside Venture backups, account saves and print. A duplicate keeps the supply requests and clears the commitments.

## Development

```
npm ci
npm run check:design
npm run dev      # http://localhost:5173/
npm test
npm run build
```
The browser suite runs against the production build. Install Chromium once before the first run.

```sh
npx playwright install --with-deps --only-shell chromium
npm run build
npm run test:e2e
```

The database (M1) lives in `supabase/`: migrations in `supabase/migrations/`, tests in `supabase/tests/sql/`. Each test file runs in one transaction, rolls back, and prints `ok - <name>` per check.

```sh
npx supabase db start   # local Supabase, needs Docker
npm run test:db
npm run test:db:local   # or: a throwaway plain Postgres, no Docker
```

Pull requests to `main` run the design check, unit tests, build, browser suite, database checks and local Supabase flows. See the [handoff](docs/handoff.md) for deployment conditions and local verification.

## Code map

- `src/domain` holds itinerary, board, gear, budget and validation rules.
- `src/state/store.tsx` coordinates browser storage in `src/storage` and account persistence in `src/cloud`.
- `src/ui` renders the app. [The design system](docs/design-system.md) describes the styles and design checks.

## Roadmap

See [Planning together](docs/prd.md#planning-together) and the [milestone plan](docs/implementation-plan.md) for Crew collaboration, sharing, calendar reminders, the shared budget and optional AI suggestions.
