# Venture launch

Use this document for the creation wizard and the four MVP roles in the [ORIVOIR living PRD v0.38](prd.md), dated December 11, 2026. The backend, sharing rules and test cases for inviting the Crew are in [Crew invitations](crew-invitations.md).

## Creation wizard

**Start a Venture** opens **Set the Scene**. Aim for a launch in under 90 seconds. A Planner can fill out all four screens and preview the invitation before signing in.

| Step | Planner action |
| --- | --- |
| 1. Set the Scene | Enter a destination, spot, or vibe. A Venture title, broader area and time zone are optional. The time zone defaults to the Planner's device and sets how dates, times and **Opt in by** are read ([implementation plan](implementation-plan.md) D10). The invite card names the zone beside any set time. |
| 2. Schedule | **Set a date** supports a single day or evening with optional times, or a multi-day Venture. On a single day or evening, an end time earlier than the start time ends the next day; the step says so under the times, for example "Ends 1:00 AM the next day." **Set for date decision** takes an optional length (**One day or evening**, or **N nights**), then the proposed dates: one or more ranges, with single days struck out, spanning at most 92 days. With a length set, at least one unbroken run must hold a stretch of that length. A required **Opt in by** deadline follows. Offer 24 hours, 3 days, or a custom deadline. |
| 3. Crew | Set **Max crew opt-ins**, which launch requires, kept separate from the optional planning headcount, which can include the Planner, household defaults and people attending without a response. The Planner picks no people here: after launch, **Invite your Crew** shares the Venture from their own phone. |
| 4. Budget & Launch | Choose **Total (Everything included)**, **Per person**, or **Skip for now**. Preview the card, including **Opt in by** for Date Decision. A fixed-date Venture sets **RSVP by** here. **Launch Venture** creates the Venture and offers **Invite your Crew**, which opens the phone’s share menu with the group link. Skipping Budget stays on this screen. |

The Planner can revisit a completed step and edit it without losing later answers. The final preview reflects those edits. On launch, a fixed-date Venture opens planning. A Venture with a date to decide opens the same Plan Board with Review dates.

The draft board accepts ideas before launch, and only the Planner sees a draft. Launch requires a fixed date or at least one proposed day. Show the length above the dates in Schedule and the invitation preview. From M8, **Past Crew** offers people from an earlier Venture who agreed to be invited again, and ORIVOIR emails them; where it sits beside **Invite your Crew** is decided before M8. A repeat Venture opens a fresh draft with selectable participants. [Planning together](user-stories.md#planning-together).

## MVP roles

| Role | Account | What the person can do |
| --- | --- | --- |
| Planner | Required at launch | Own the Venture, invite the Crew by sharing the group link from their own phone, manage access, lock the date and set **RSVP by**, make plan choices, and lead planning. Sign-in, with Google or the email code, restores the draft and preview. |
| Collaborator | Required, plus the Planner’s approval | Opt in, submit availability and RSVP, give or withdraw a 👍 on open options, suggest ideas, and start child Ventures. |
| Attendee | Optional | Opt in, submit their own availability and RSVP, and give or withdraw a 👍 on open options. A private response credential restores their Crew entry. |
| Viewer | Required to request access | A private emailed **Request to follow** action signs in or creates the account and submits one pending request. A signed-in group-link visitor can request directly, and the Planner can share a follow link with **Invite to follow**. After Planner approval, read the redacted plan from **My Ventures → Following**. |

An Attendee who logged in can tap **Send [Planner] a request to be a Collaborator?** after answering, and becomes one when the Planner taps **Approve**. A guest Attendee first links their verified account to the existing entry using the private response credential. They keep their spot, availability, RSVP, and support votes. Collaborator actions use the linked account.

## Implementation milestones

The full build order for all 50 MVP stories, with decisions and dependencies, is in the [implementation plan](implementation-plan.md). The notes below cover launch.

- **Wizard** uses local persistence and the existing planning and Date Decision workspaces. The invite preview is available for both schedule modes.
- **Budget persistence** saves the entered amount, currency, and basis. A per-person budget keeps the amount the Planner entered, and the group total follows every headcount change. Every budget calculation still reads the saved group total, so Ventures saved earlier load as total budgets without migration. The Budget pill under the Venture title shows the target as entered, such as **$150 per person** or **$600 total**, or **+Set budget**. Every state opens the Budget view, where the Planner sets or edits the target and sees the planning headcount from **Who**. Switching the basis keeps the group total. See [BUDGET-01](user-stories.md#budget-01).
- **Shared launch and joining** use one forwardable group link per Venture, shared by the Planner with **Invite your Crew**. ORIVOIR sends no invitations and stores no Crew contact details (D4). The first successful availability or RSVP response takes one spot. Sharing, opening and previewing use none.
- **Date Lock-In** asks for **RSVP by** and prepares the same card a fixed-date launch would. **Share the date** sends it to the same chat on the group URL. An RSVP updates the same Crew entry that supplied availability, until **RSVP by**.
