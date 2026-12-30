# Plan Board

The [PRD](prd.md#plan-board) defines the full product. This guide describes what a Planner can do in this branch, how existing Ventures carry over and what still needs Crew access.

Everything here that opens or closes, and anything added later, uses the one expanding motion in [design system §10](design-system.md#10-motion).

## Start with the plan

A Saturday dinner can be complete with one entry. Open **+ Add to the Venture → Food**, type “Pizza on the terrace” and choose **Lock it in**. The choice appears on the itinerary and print view. A price, if entered, counts once. No poll, stay or travel details are required.

Both schedule modes land on the board. Its cover is the Venture card the Crew receives, with **Invite your Crew** and **Edit Venture** at its top and the actions menu beside **Edit Venture**. Above the cover, **Adventure planner** sits beside the wordmark. **All Ventures** and **Settings** share the ruled row below (PRD v0.105); **Add adults and children** sits right under the card, then **Add a note**, then the budget and **Review dates**, all in the same cover (PRD v0.49, v0.50). **Invite your Crew** opens its fields right under the button, above the card (PRD v0.82). The whole people count under the card opens **Who** (PRD v0.94). **Review dates** returns to Date Decision. While dates are open, use relative days. A shorter schedule flags entries outside the new dates so the Planner can move them. Use **Whole Venture**, above the first day, for items spanning days. A Venture of one day or evening plans on one list, with no day heading, **Add a day** or **Whole Venture** (PRD v0.42). While dates are open, the cover counts down with **Time left to pick dates: [time left]**; the card shows the dates, so the cover doesn't repeat them or the length (PRD v0.48).

**Edit Venture** opens the title, optional place and area, schedule, planning headcount and budget in the board header. The time zone opens on request. The single headcount preserves previous household counts and drives per-person totals. RSVP capacity is separate. **Done** returns to the board. **Print one-sheet** lives in the Venture actions menu.

## Decide what to add

| Choice | Starting question |
| --- | --- |
| Activity | What activities should we do? |
| Food | What’s the plan for food? |
| Stay, for overnight plans | Where should we stay? |
| Flights | Which flights should we take? |
| Transport | How should we get around? |
| Other | What other adventures shall we have? |

The title is editable. Opening a prompt saves nothing. **Lock it in** is the main button and needs a typed answer. **Save as a question** starts an open question that only you see for now, with a typed answer as its first option. A Planner can support several ideas or **Lock this option** with zero votes. Only the chosen option contributes to the itinerary and costs. See [BOARD-01](user-stories.md#board-01), [BOARD-04](user-stories.md#board-04) and [BOARD-05](user-stories.md#board-05).

**Food** works on its own. **Potluck**, **Cook together**, **Order in** and **Eat out** change the prompt and keep the answer. **Add another dish** keeps the first dish in place. Use **What to bring** to divide supplies. A food choice and a claim are independent. The planned restaurant search belongs only to **Eat out**.

## Times within a day

**When? (optional)** shows as soon as you choose what to add, with **Morning**, **Afternoon**, **Evening** or **Set a time** (PRD v0.90, [BOARD-06](user-stories.md#board-06)). A day stays one list, in order, until you choose a part of the day for something. It then divides into those parts, with **Any time** last. An exact time stands in the part that holds it. Change it under **Move or remove**, or set an exact time in **Edit details**. [`dayParts.ts`](../src/domain/dayParts.ts) holds the rules.

## Ideas from the Crew

Someone the Planner approved on **Who** adds ideas from the plan on their invitation (PRD v0.90, [BOARD-02](user-stories.md#board-02)). Each stands in its day as **[Name]’s idea**, with **Add to the plan** and **Set aside**. The open questions on this board still don’t reach the Crew.

If the person deletes their account, an idea already in the plan stays, with no name on it. One still waiting or set aside is deleted ([Account deletion](account-deletion.md), not built). The plan keeps the idea’s words, so a name typed into them stays until someone asks for it to go.

## Places and homes

Once **Where** has a place, **Edit details** asks **Public place** or **Someone’s home** (`placeKind` on the option, PRD v0.86, [BOARD-06](user-stories.md#board-06)). Changing a public place’s text clears the mark, so a new address is asked about again. A home then adds **Can see home addresses** beside each person on **Who**, off until the Planner turns it on (`memberships.sees_homes`, set by `set_sees_homes`).

The database function `crew_place` decides what one member may see: a public place, a home’s address if they’re approved, a home with no address if they aren’t, and nothing for a place nobody has marked. Nothing on the board reaches the Crew today. The Crew’s read-only plan must take every place from `crew_place`, and leave out an option’s base, link and notes and the Venture’s own place, which can hold an address too. A name is always shown, so an address typed there isn’t protected.

## What to bring

A potluck and a hike use the same list. Open it from any day or from **Potluck**. In **All gear**, add an item and quantity.

| Example | Type | Result |
| --- | --- | --- |
| Six folding chairs | Shared gear | Claim two and four remain. Release one and five remain. |
| One water bottle each | Bring your own | Everyone needs one. There is no shared quantity to claim. |

**My list** combines personal items and claimed quantities. Packed checks stay in this browser, separate from the Venture. Print lists quantities without names or packing progress. A duplicate starts with the requested items and empty claims. A claim never changes the budget, a vote, a booking or an RSVP. See [BOARD-09](user-stories.md#board-09).

## Persistence and older links

- The board lives at `/ventures/:id/plan`. The `setup` route expands **Edit Venture**. Dates, budget and print keep their own paths. Old Explore and Itinerary paths load the board. Old hash links resolve under the current site base. An imported Venture has a new account ID, so reopen it from Ventures.
- [Board rules](../src/domain/board.ts) give each earlier ungrouped option a stable decision ID. Two selected dinners stay separate. The selected candidate drives board, budget and print. Existing travel details stay Planner-only.
- The [store](../src/state/store.tsx) saves through the existing browser or account path. The account row keeps decisions and gear in Planner-only `planning_data`. Browser import resets both brief visibility flags to private. Earlier answers remain available to the Planner. Only a shared brief’s feel line goes to print. See [BOARD-08](user-stories.md#board-08).
- [Gear rules](../src/domain/gear.ts) reject stale revisions, duplicate items of the same kind, excessive claims and renaming a claimed item. The current screen uses only the Planner. The Planner can test personal votes and claims. The board sends no invitations.

## Before enabling the Crew

[Collaborators](user-stories.md#flow-03) can suggest ideas. All active Crew can vote on open choices and claim their own units, including Attendees using a private guest credential. A [Viewer](user-stories.md#view-03) has neither permission and receives no list or claim data.

M5 needs server-authorized records. Keep the private Planner row out of Crew responses. Derive the actor from membership, recheck access, revision and available units in a single transaction, and return current quantities on conflict. Release a departing member’s claims, and delete their claims and votes when they delete their account. Test two sessions racing for the last unit, removal during an edit, and redaction for Viewers. Local reducer checks alone cannot enforce this across devices.

## Verification

Run `npm test`, `npm run check:design`, `npm run build` and `npm run test:e2e -- --forbid-only`. The [browser scenarios](../e2e/plan-board.spec.ts) cover a dinner, questions, Food, gear, old data, editing and print. [Route checks](../e2e/routes.spec.ts) exercise bookmarks. [Account mapping tests](../src/cloud/ventures.test.ts) check import privacy and retention. Use the [handoff](handoff.md) for database and local Supabase tests.
