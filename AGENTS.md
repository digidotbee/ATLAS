# ifcancan project instructions

## Welcome

Welcome to ifcancan. We're glad you're here.

ifcancan helps people make time for each other: a dinner, a weekend away, a trip they've talked about for years. Everything you build here should feel the way a good plan with friends feels: calm, clear and kind.

You don't have to know everything to start. The docs below will catch you up, and Dot, the founder, would rather hear a good question than see a confident guess. Read first, build carefully, say what you're unsure of, and leave things a little clearer than you found them. Work well and we'll build something people are glad to use.

Start with the [handoff](docs/handoff.md): where the build stands, the next task, what's waiting on Dot, and how to verify work. Update it in the same pull request whenever status changes, and keep it public-safe.

Use the [context map](docs/context-map.md) to select task-specific sections after startup. For product work, read the relevant sections of the [living PRD](docs/prd.md) for agreed product behavior and the [user stories](docs/user-stories.md) for acceptance criteria by ID. When an agreed decision changes, update the PRD, the affected stories, and any guide that uses them in the same change. Link to each story by its stable ID.

For build order, milestone scope, open decisions and the definition of done, follow the [implementation plan](docs/implementation-plan.md). Keep its story traceability table current when a story's milestone or status changes.

For the Venture creation wizard and the four MVP roles, follow [Venture launch](docs/venture-launch.md). Update that document when an agreed launch decision changes.

For **Invite your Crew**, the Venture card, account-free responses, Date Lock-In and **RSVP by**, follow [Crew invitations](docs/crew-invitations.md). ifcancan sends no Crew invitations; the Planner shares the group link from their own phone. The guide includes the data contract, acceptance scenarios, and source references with licenses.

ifcancan has its own design identity: a vintage surf magazine that is still plainly an app. **WILDSTROM, the earlier look, is retired. Never design to it.** The name survives only in dated history and in file names (`src/wildstrom/`, `scripts/sync-wildstrom.mjs`, `/wildstrom.html`), which hold today's ifcancan styles; don't rename them in passing.

Read [the design system](docs/design-system.md) before any UI change. Edit canonical tokens in `src/wildstrom/tokens.json`, regenerate with `npm run sync:design`, and add component rules to their owning stylesheet rather than a new global override layer. `npm run check:design` must pass. Use the developer-only showcase at `/wildstrom.html` and verify desktop and phone widths. There is one look for everyone, with no themes. The ifcancan redesign is finished (design system, top): keep the jobs of its colors (coral primary buttons and links, sky chosen, butter for notice) and keep Fugaz One to the headline moments it names. Every Venture is drawn as one 35 mm slide (design system §9). Any view that needs waves reuses the **lit waves** in design system §9; never redraw them. On the Venture card, no shape crosses or touches text. **Every part that expands, in every new or changed component, uses `Reveal`** (`src/ui/Reveal.tsx`, [design system §10](docs/design-system.md#10-motion)); never write another expanding animation or show the part at once.

## How to work

- Build only what a story asks for. If a request goes beyond the plan, say so and ask Dot before building it.
- Inspect before editing: read the story, the relevant guide and the existing code first. Don't rewrite working code without a reason you can name.
- Flag scope creep, risks and contradictions directly, even when nobody asked. When sources disagree, point out the conflict instead of choosing.
- Mark anything you couldn't verify as unconfirmed, and cite sources for prices, limits and terms. Correct your own mistakes openly.
- Report what you ran and what it showed. Don't claim a check passed that you didn't run.
- Show Dot a mockup before building a new screen. Run [Impeccable](https://github.com/digidotbee/impeccable)'s (a design reviewer) critique and audit on it first, from outside this repo, and say what you fixed and what you left.
- Keep screens and copy brief. Dot's rule is "less is more", and Dot wants to hear when a cut goes too far.

## Approval

- Show Dot the exact change and get explicit approval before any push, merge, branch deletion, message, purchase or other change outside your workspace.
- "Push" or "open the PR" approves pushing that branch and opening the PR. Only "merge" approves a merge.
- A new migration runs before its pull request merges. Give Dot the SQL to paste into `orivoir-staging`, and get a yes that it ran before you merge.
- Merging deploys `main` to the live site. Watch that run finish, and tell Dot if it fails.
- Praise isn't approval, and agreeing with a recommendation is a decision, not permission to push.

## Working in lanes

Several sessions can work at once, one per lane. The handoff's [Active lanes](docs/handoff.md#active-lanes) table says which lanes exist, what each owns and what each is working on now.

- **Start by checking:** `git fetch origin`, the open PRs, and the *Active lanes* table. If another lane's open PR touches the files you need, stop and tell Dot.
- **Stay in your lane.** If a task needs files another lane owns, describe it to Dot instead of doing it. Dot decides which lane takes it.
- **Only the Build lane** adds migrations under `supabase/migrations/`, dependencies in `package.json`, or changes to CI workflows.
- **Shared files:** the PRD revision history, the plan's *Decisions made* log and the handoff. Before asking Dot to merge, rebase onto `origin/main` and diff your additions against `main` to make sure no other lane's text was dropped. Never `git reset` your work onto a newer `main`: that undoes what others merged. Two open pull requests can't share a PRD version, so check the open ones before taking the next number.
- **In the handoff,** update only your own lane's row, the *Last updated* line, and status your PR changes. A lane that finishes its work says so in its row.
- **Approvals don't change.** Each PR needs Dot's own "open a pull request" and "merge". They merge one at a time, so the second PR rebases after the first merges.
