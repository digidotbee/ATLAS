# Find what you need

Welcome to ifcancan. Start with AGENTS.md and the current handoff. Reuse current text already loaded. Check origin, open PRs and lane ownership before touching files. Flag overlaps or conflicting instructions to Dot. Follow any private project instructions separately. Never copy private notes into GitHub.

## Choose the reading for the job

For product work, find the affected story IDs in [user stories](user-stories.md). Read the matching [PRD](prd.md) sections, acceptance criteria and [plan](implementation-plan.md) entries before editing. Inspect existing code, tests and relevant guides. Follow linked requirements and expand the reading whenever scope or dependencies are unclear.

| Work | Additional reading and checks |
| --- | --- |
| Any visual change | Read the [design system](design-system.md) first. Inspect the component, owning stylesheet and tokens. Compare before and after at phone and desktop widths. Run `npm run check:design`. |
| Anything that expands or collapses | Use `Reveal` or `Details` from `src/ui/Reveal.tsx`, as [design system §10](design-system.md#10-motion) describes. It is the treatment for every new expanding component. |
| Wizard or scheduling | [Venture launch](venture-launch.md), plus [Crew invitations](crew-invitations.md) for shared dates and [reminders](calendar-reminders.md) for calendar exports |
| Crew, sign-in or sharing | [Crew invitations](crew-invitations.md), relevant access rules, privacy requirements and tests |
| Deleting an account or an answer | [Account deletion](account-deletion.md), the [privacy policy](legal/privacy.md) and the [terms](legal/terms.md). A new place that stores something about a person gets a row in the guide. |
| Pilot measures or usage events | [Pilot measures](pilot-measures.md), [Account deletion](account-deletion.md) point 8 and the [privacy policy](legal/privacy.md) |
| Board or claims | [Plan Board](plan-board.md) and linked visibility rules |
| Workflow documentation only | Instructions, affected guides and inbound links. Check that references resolve. |
| Any new wording Dot hasn't chosen | Add it to [wording Claude drafted](claude-drafted-copy.md). |
| Historical behavior | Search [build history](archive/build-history.md) for the particular feature. Current requirements take precedence. |

Use every applicable row. Read full logs when needed. Report concise results and failures. Never drop checks to meet a token target.

## One task at a time

Use Dot's request or an existing GitHub issue as the assignment. Record the goal, lane, story IDs and completion checks once. Creating or commenting on an issue requires Dot's approval. For unfinished work use the [switching guide](checkpoints/README.md).
