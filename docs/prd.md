# ORIVOIR Living PRD

**Version 0.40 · December 12, 2026 · MVP v1.0**

[User stories and acceptance criteria](user-stories.md)

## Product intent

**Founder’s vision.** A friendly, intentional app that makes it effortless for my friends and family to plan adventures together.

“Good things await. Gather your people. Pick a date. Plan something worth looking forward to together.”

ORIVOIR helps groups coordinate Ventures ranging from a few hours to several weeks. The Planner journey takes a group from a rough idea to a locked date, coordinated plans and transit, and a shared budget. Human decisions drive the flow. The consumer core is free. ORIVOIR plans to earn commission from booking sites through clearly labeled paid links, under the rules in [Paid booking links](#paid-booking-links).

This version defines creation, Date Lock-In, account requirements, and access for Viewers. It also defines the Plan Board, shared budget, and optional in-app AI suggestions and records the remaining Journey 1 milestones for later ideation. Update this document as decisions change and add a dated entry to the revision history.

## Planning together

MVP v1.0 includes FLOW-01, FLOW-02, FLOW-03 and CREW-10. Release acceptance covers all four stories.

The aim is to make real adventures with other people easy to start and repeat. A Venture can be a potluck, a walk or a holiday. A plan is one version of the Venture. An idea belongs to a plan or decision. A child Venture is an optional activity with its own host and participants.

Open the working board from the draft, which only the Planner sees until launch. Require fixed dates or at least one proposed day at launch. Put the length, such as **2 nights**, above **Between May 28 and June 6** on the board and invitation. Display a shared duration once, or show each alternative’s duration beside it. Do not require a destination, price or itinerary to suggest a plan.

Start with one plan. **+ Add to the Venture** adds a direct choice or opens a question. **+ Add an idea** adds an option to a question. **Suggest another plan** introduces a whole alternative to the same Crew. Compare relevant details such as host and contributions for a potluck, or duration, activities and estimates for a weekend away. Keep relative days and unscheduled ideas. **Choose this plan** keeps its contents and moves alternatives under **Other plans**. Plan choice and date lock can happen in either order. Only the chosen plan contributes its costs to the working budget. On date lock, map relative days to dates and flag overflow for review. Changes to proposal dates or duration prompt supporters to reconfirm; a changed locked date returns RSVPs to pending.

Show one next action appropriate to the person and current decision. **Ask the Crew** features an existing question for a vote. **Ask Collaborators for ideas** opens a question for suggestions. Make the names behind support counts available to eligible Crew. Confirm when someone has answered. Keep support, availability and final attendance distinct.

Offer optional **Save to My Ventures** after a guest response. Adding an idea and starting a side plan take a Collaborator. A member who isn't one sees why before writing anything, so nothing waits or gets lost: they can log in or sign up and ask the Planner, or return to the Venture as a guest (**Only Collaborators add ideas**, below). Log in links the same private Crew entry and comes back to the same place. A completed Venture can also lead into drafting the guest’s own Venture.

After a gathering, **Let this Crew invite me again** enables future invitations from eligible fellow participants through ORIVOIR. Keep consent revocable and specific to the shared gathering. Saving that choice requires an account, so ORIVOIR reaches people later only through their own sign-in email; a guest creates an account to opt in. A Past Crew invitation offers **Don't invite me from this person again**, which stops further Past Crew invitations from that person. **Invite Crew → Past Crew** starts with the outing people remember. **Plan something together again** starts from the completed outing and opens a new draft. Both allow selection of individual consenting participants, preserve their private contact details and issue fresh invitations. The inviting Planner never sees a Past Crew recipient's contact details. A side plan has its own Crew and invitation boundary, and leaving or removal from the main Crew ends side-plan membership too.

A Planner can deliberately open a Venture to friends of the Crew, with a visible audience and optional available spots. Begin side plans with the main Crew. A wider discovery audience is a separate product surface; exact eligibility, identity and moderation rules must be defined before release. Repeating a gathering can later become a recurring Venture. A single invitation never enrolls anyone in future gatherings.

## Roles and accounts

| Role | Account requirement | MVP permissions |
|---|---|---|
| Planner | Required at launch. The wizard and card preview work before sign-in. | Owns the Venture, invites the Crew by sharing the group link, locks the date and itinerary, manages access and supply requests, and can claim items. |
| Collaborator | Account required, and the Planner approves the member’s request to collaborate. A private response credential restores the same Crew entry. | Can opt in, submit their own availability and RSVP, support options open for voting, add suggestions, claim or release their own gear and start child Ventures. |
| Attendee | No account required, though they can log in. A private response credential restores the same Crew entry. An Attendee who logged in can ask the Planner to make them a Collaborator. | Can opt in, submit their own availability and RSVP, and give or withdraw a 👍 on options open for voting. Can claim and release their own gear. |
| Viewer | Required to submit a view-only access request. | After Planner approval, can open the shared, redacted plan from **My Ventures → Following**. No access to gear or claims. |

For sign-in or account creation by a Planner, a Collaborator or an invitee who chooses to log in on the invitation, ORIVOIR’s log in or sign up screen offers the email code, with **Continue with Google** under it (Dot, December 12, 2026). With Google, Google confirms the person’s email address and ORIVOIR receives only their email, name and profile photo, never their contacts or anything else from their Google account. With the email code, ORIVOIR emails a temporary code such as `482913` to the person’s address. They enter it in the browser. The sign-in service checks that it matches the address, is unexpired and unused, then accepts it once and signs them in. Both ways lead to the same account when the email address is the same. Google’s name and photo are only suggestions on the sign-up step; the person can change or remove them, and a photo is kept only if they keep it. Preserve the Planner’s draft and invite preview through sign-in and return them to the final launch action. For a Viewer requesting access, put a private sign-in link inside the email’s **Request to follow** button so they can complete the action without typing a code. An ordinary Attendee can respond from the Venture’s group link without an account. All invite flows work in the browser.

**Deleting an account (D14).** Anyone with an account can delete it themselves from their account settings, after a confirmation that says it can't be undone. A Planner first cancels or finishes each launched Venture they plan that hasn't ended, through **Cancel Venture**. Deleting removes the person's email, name and sign-in, signs them out everywhere, and removes them from every Crew as **Remove from Crew** does, so their answers leave the counts. Pilot events keep only an account ID that no longer points to anyone. The [privacy policy](legal/privacy.md) describes it.

## Venture creation

### Homepage entry

The Planner lands on a homepage with an illustrated hero, the headline **Good things await.**, and the subtitle “Gather your people. Pick a date. Plan something worth looking forward to together.” Selecting **Start a Venture** opens **Set the Scene**, the first step in the creation wizard. Below the hero, the homepage shows the Planner’s Ventures or an empty state.

[Homepage source](../src/ui/TripList.tsx)

### Creation wizard

Aim for a four-step wizard that takes under 90 seconds. Keep optional travel fields out of casual Ventures.

| Step | Requirements |
|---|---|
| Set the Scene | Capture a destination, spot, or vibe. Venture title and broader area are optional. |
| Schedule | **Set a date** supports a single day or evening, optional times, and multi-day Ventures. On a single day or evening, an end time earlier than the start time ends the next day, and every place the times appear says so, for example "9:00 PM – 1:00 AM (next day)". A multi-day Venture whose end date is its start date still needs an end time at or after the start time. **Set for date decision** captures the length first, then the proposed dates and the required **Opt in by** cutoff. The length is optional: **One day or evening**, or **N nights**. The Planner proposes one or more date ranges and can strike single days out of them. The proposal spans at most 92 days, and with a length set, at least one unbroken run must hold a stretch of that length. Offer 24 hours, 3 days, or a custom deadline for the cutoff. |
| Crew | Set **Max crew opt-ins**, which is required, and the optional planning headcount, kept separate. The Planner doesn’t pick people in ORIVOIR: after launch, **Invite your Crew** shares the Venture from the Planner’s own phone ([Crew opt-in and sharing](#crew-opt-in-and-sharing)). |
| Budget & Launch | Offer **Total (Everything included)**, **Per person**, and **Skip for now**. Save the amount, currency, and basis. Preview the invite card and show **Opt in by** for Date Decision. **Launch Venture** creates the Venture and offers **Invite your Crew**. A fixed-date Venture also sets its **RSVP by** date here ([Date Lock-In](#date-lock-in)). Skipping Budget keeps the final action on this screen. |

Fixed dates launch directly into **planning** with the standard **Set a date** RSVP invitation. Its card shows the Venture title, the date or date range, and any set times in the Venture time zone. Date Decision launches into **voting** with an availability invitation. Existing Crew members return from availability to RSVP through their private response access.

### Crew opt-in and sharing

**Invite your Crew.** ORIVOIR sends no invitations itself: no texts and no invite emails. After launch, **Invite your Crew** opens the device’s own share menu with a short message and the Venture’s group link. The Planner sends it from their own phone or account, in Messages, WhatsApp, email or any other app, to a group chat they already have or to people they choose from their own contacts. ORIVOIR never learns who received it and stores no phone numbers, email addresses, contact labels or contact photos for the Crew. On a phone, that menu lists the apps the Planner has installed, such as Discord, Slack, Messenger or TikTok, as well as Messages and WhatsApp. On a computer, ORIVOIR shows its own menu, because a computer’s share menu lists few chat apps. It leads with **Copy invite**, which copies the message and link to paste into any app, such as Discord, Slack, Facebook, WhatsApp or TikTok. **More apps** opens the computer’s own share menu where it has one, and **Email** opens the Planner’s own email app. The message reads well where no preview appears, for example “Cabin weekend? Pick the dates that work for you by Fri, Dec 11.” followed by the link. The Planner can share again at any time.

**The Venture card.** Apps that show link previews, such as Messages, WhatsApp, Slack and Discord, show the Venture card, and tapping it opens the invitation. The card uses only preview-safe fields: the Venture title, the proposed dates or the locked date, the deadline, and the Planner’s first name. Before lock it reads **Pick your dates by [Opt in by]**; for a locked or fixed date it reads **Count you in? Respond by: [RSVP by]**. One picture serves every recipient, so ORIVOIR draws it in the Planner’s theme (Storm or Daylight) and date format at the moment they share. The invitation page follows each visitor’s own date format and their device’s light or dark setting, so a Planner in Storm can send a card that opens in Daylight on a phone set to light mode (Dot, December 12, 2026). Crew names, private links, addresses, the Venture brief, maps and paid links never appear on the card. Its picture is five layered waves along the bottom in the theme’s landscape colors, with no sun: the title and dates are the light, and the wave crests nearest them catch it. No shape crosses or touches the text, and the locked dates are only slightly larger than the proposed date chips. A long title shrinks; it may use two lines, but stops at one line, ending in “…”, when the dates need the room: more than one proposed date range, or locked dates that cross a year. The card shows at most two proposed date ranges, always the first two in the order the Planner proposed them; any more appear as one **+N more** chip, and if two ranges don’t fit on one row, the card shows one range and **+N more**. Card dates use the short form (“Wed, Dec 15”) in the Planner’s order.

**The invitation page** (Dot, December 12, 2026). From the top: the ORIVOIR wordmark, at a size with presence, in the visitor’s theme; then the Venture card itself, in the Planner’s theme, a little taller than the share image, with **[Planner] invited you to** as its first line above the title and no wordmark of its own; then **Continue with Google** and **Log in or sign up with email**; then an **or just answer** divider; then the name field, labeled **Give [Planner] your name**; then the RSVP actions or the availability calendar (account first, Dot, December 12, 2026). The place and the spot count don’t repeat under the card. On the page, the card’s waves drift slowly; the light and the text stay still, and with reduced motion nothing moves. Every line of text, inside the card and out, starts at one inset from the page edge, and the card, the name field and the buttons share the page edge; the name field is a box with the card’s corner radius.

| How someone arrives | What happens |
|---|---|
| Group link | The Venture’s one forwardable link, shared by the Planner. While entry is open, a new visitor enters their name and submits availability, including **None of these work**, or a fixed-date RSVP, with no account or app. Under the card, the page offers **Continue with Google** and **Log in or sign up with email** first, then **or just answer** and the name field, labeled **Give [Planner] your name** (also its accessible name). The name is required so the Planner knows who answered. If an active member already uses that name, suggest adding an initial without blocking. **Continue with Google** starts Google sign-in from the page; **Log in or sign up with email** opens ORIVOIR’s log in or sign up screen at the email code. Signing up asks for a name and an optional photo. Either way, the person comes straight back to the same invitation with their name and photo filled in, and their response is linked to their account. Logging in doesn’t make them a Collaborator; after they answer, they can ask (**Ask to collaborate**, below). If the account already has an entry in this Venture, it reopens instead. Leaving without submitting takes no spot and records nothing. A fixed or locked date is answered with one tap, **Count me in** or **Can’t make it**, with no dates to pick; the dates show on the card above the field. These two are the page’s only log in links. |
| Return or upgrade | On the same device, the link reopens as **Responding as [name]**. Private **Manage my response** restores the same entry on another device. Each member has one current availability response and one current RSVP. Linking a verified account requires the member’s private credential and preserves their spot, votes and responses. A linked account doesn’t make anyone a Collaborator; the Planner approves that. |

**Recognize the reply.** In the Planner’s **Who** view, each member appears under the name they entered, or their account’s name if they logged in, beside their latest answer, such as **Linda · Saturday works**. Members who logged in are listed first, with their account photo when they have one, then everyone else; every Crew list the Planner sees uses that order. ORIVOIR can’t list people who received the message but haven’t answered; the Planner sees that in their own chat. A message preview does not establish attendance.

**Ask to collaborate.** After a member who logged in submits an answer, their confirmation shows **Send [Planner] a request to be a Collaborator?** One tap sends it, and the link becomes **Collaborator request sent**. Each member can send one request per Venture. The Planner sees **[Name] wants to be a Collaborator** at the top of **Who**, with **Approve** and **Not now**. **Approve** makes them a Collaborator, keeping their entry, spot, answers and support, and they see **You’re a Collaborator now.** the next time they open the Venture. **Not now** moves the request to that member’s row, where **Approve** stays available, and the member isn’t told. ORIVOIR sends no message either way. A guest who creates an account later and links their entry gets the same link, and so does a logged-in member who taps **+ Add an idea** or **Start a side plan** (**Only Collaborators add ideas**).

**Count a response once.** The group link uses **Max crew opt-ins**, which every Venture has: launch asks for it, because a link can be forwarded beyond the people the Planner meant. The planning headcount can include the Planner and people attending without responding. Sharing or opening uses zero spots. The first successful availability or RSVP submission creates one active Attendee entry and takes one spot. Concurrent submissions for the last spot admit one new member. A further new join sees **This Venture has departed. All [limit] spots are filled.** Existing members can update availability while voting is open. The cutoff or early lock closes Date Decision to new opt-ins. Late visitors can **Request to follow**. **Remove from Crew** revokes the member’s private links, excludes their responses from active counts and reopens a spot if joining remains open. The Planner can also raise the limit. A removed person can make a fresh opt-in through the group link while joining is open.

**Why ORIVOIR doesn’t send invitations.** Texts sent for a Planner to people who never opted in carry legal and carrier-registration risk, and invite emails would need their own review. Sharing from the Planner’s own phone avoids both, keeps the Crew’s contact details out of ORIVOIR, and puts updates in the conversation the group already uses (implementation plan D4). ORIVOIR’s own email is for sign-in codes and for emails a person asks for themselves, such as **Request to follow**. Inviting a Viewer works the same way: **Invite to follow** shares a follow link from the Planner’s phone instead of ORIVOIR emailing an address the Planner types.

### Calendar reminders and Planner nudges

Reminders come from each person’s own calendar app, the way a calendar invitation’s do, and ORIVOIR still sends nothing (D4, D21). Details are in [Calendar reminders](calendar-reminders.md).

**For the Crew.** The invitation shows **Get a reminder before [Opt in by]** as soon as it opens, before anyone answers, below the main action. It offers **Subscribe**, a calendar feed for the Venture that updates itself, first, and **Add to calendar**, a one-time file. Tapping it creates no entry, takes no spot and records nothing about the person. The calendar gets the **Opt in by** deadline with an alarm one day before; after the lock, the locked dates (alarms one day and two hours before) and **RSVP by** (an alarm one day before). Events carry only card-safe fields in the Venture time zone: no location, Crew names or private links. Subscribed calendars refresh on their own schedule, sometimes hours later, and some apps drop alarms.

**For the Planner.** The Planner’s own calendar feed adds **Check in with your Crew** two days before **Opt in by** and before **RSVP by**. In those two days the Venture shows a nudge card, such as “5 have answered. Opt in by is Friday.”, with **Send a reminder**: two or three fixed messages that open the same share menu as **Invite your Crew**, with the text and link filled in. The Planner picks the group chat; ORIVOIR can’t fill in recipients and keeps no phone numbers. Before the lock it is one reminder to the whole group. Before **RSVP by**, the card names members who opted in but haven’t RSVPed. When a locked date changes (D7), or the Planner cancels the Venture (D22), **Let your Crew know** offers the message already written.

### Cancelling a Venture

Only the Planner can cancel a Venture, at any time after launch (D22). A child Venture’s own Planner can cancel the child Venture. Details are in [Calendar reminders](calendar-reminders.md#a-cancelled-venture) for the calendar feed.

1. **Confirm.** **Cancel Venture** sits inside **Edit Venture**, away from the main actions. It opens a short panel, **Cancel this Venture?**, that says the Crew will see it was cancelled and that it can’t be undone, with **Cancel Venture** and **Keep it**. If any option is marked **Booked**, the panel lists them, because the Planner still cancels those with the provider. If the Venture has side plans, the panel names each one with its Planner, how many are going and how many options are booked, such as “Also cancels Saturday kayaking (Jules · 4 going · 1 booked)”.
2. **Save.** The server records the cancellation once, with a stable operation key so a double tap cancels once. Cancelling the main Venture also cancels its child Ventures in the same save, so the main Venture is never cancelled while a side plan still looks live. If saving fails, nothing changes.
3. **Tell the Crew.** Only once the cancellation is saved, **Let your Crew know** opens with two fixed messages, such as “Sorry, Cabin weekend is cancelled.”, and the same share menu as **Invite your Crew**. Closing the menu isn’t an error; the card stays on the Venture until the Planner shares or dismisses it.

| Who | What they see after a cancel |
|---|---|
| Planner | The Venture stays in their list, marked **Cancelled**, read-only. Nothing can be added, answered or locked. |
| Crew members and new visitors | The group link and private response links show **[Title] was cancelled.** with the dates it had and the Planner’s first name. They no longer see the plan, brief or Crew. Answers, RSVPs, support, ideas and Collaborator requests are refused at the server. |
| Viewers | The Venture shows as **Cancelled** under **Following**, without the plan. Pending follow requests close. |
| Side-plan Planners | Their side plan shows **[Side plan] was cancelled because [Venture] was.**, read-only, with its own list of **Booked** options and its own **Let your Crew know** card for their subgroup, because only they can cancel those bookings and their subgroup may have its own chat. |
| Side-plan members | The side plan shows **[Side plan] was cancelled because [Venture] was.** |
| Link previews | The Venture card shows **Cancelled** in place of the dates and deadline, with a new card image address. Chats that saved the old card may keep showing it. |
| Calendars | The feed keeps each event, renamed “Cancelled: [Title]”, marked cancelled and with no alarms, until the Venture’s original end date (or **Opt in by**, before a lock), then holds nothing. The Planner’s **Check in with your Crew** events go. A calendar file someone already added can’t change, which is why **Let your Crew know** matters. |

A cancelled Venture never completes, so it is never a source for **Past Crew**. Cancelling is final in MVP: there is no reopen. How long a cancelled Venture’s data is kept before it is deleted follows the general retention rule in the privacy policy (D14), not a rule of its own.

### Budget amount and basis

Preserve the original budget entry in new and edited Ventures. The Budget pill reads from that saved entry and displays both the amount and its basis. For example, **$150 per person** still displays after the party grows from four to six. A group estimate can be derived when needed using an explicit headcount without overwriting the saved entry. For older Ventures with only a saved total, display it as a total. The Planner can edit the budget to set a per-person amount.

## Date Lock-In

The Crew answers on calendars of the Planner's proposed dates: one month grid for each month with proposed days, showing only the weeks that contain them. Every day in those weeks that isn't proposed shows a red X, can't be selected, and is named "Not proposed" for screen readers. A one-line legend explains the X, and its shape carries the meaning as well as its color.

An invitee answers in any of three ways:

- tap single days
- select a range by tapping its first and last day, which selects every proposed day between them
- tap **Available every day**, which selects every proposed day and switches taps to clearing the days they can't make

A cleared day looks empty, never crossed out: the red X means only that the Planner didn't propose the day. Whichever way someone answers, it saves as the set of proposed days they can make, in the Venture time zone. One answer covers every proposed range, with one Crew entry and one spot. **None of these work** clears all selections and records an explicit empty response on submission. Edits replace the person's previous answer while voting is open. For a Venture of one day or evening, the answer is yes or no for each day; partial availability within a day isn't in MVP.

The voting workspace shows response pills, a cutoff countdown, and two layers on the same calendars: how many people can make each day, and, with a length set, the best stretches highlighted. A stretch of the Planner's length can start on any proposed day but never crosses a day that isn't proposed. Stretches are ranked by how many people can make every day of them, then by how many can make part, then earliest first. Each person counts once per stretch, for all of it or for part. When every partial respondent picked the same single day, the summary names it, as in **4 for all 3 days · 1 for Saturday only**. Otherwise it reads **N for part**, and tapping the stretch shows who can make which days. Without a length, the Planner sees counts per day. A daily total includes everyone who selected that day.

| Situation | Product behavior |
|---|---|
| Voting is open | Invitees can submit or edit their availability. The Planner sees counts per day, ranked stretches when a length is set, and the response status of known Crew members. |
| Cutoff passes | Availability submissions close at the server. The Venture remains in the date-decision workspace with voting closed. The Planner sees the results and can lock a time or move the cutoff forward. Only people who successfully opted in appear on the Crew response roster. |
| Everyone replies without a clear match | Show the overlap and let the Planner lock a partial match or revise the proposed dates and reopen voting. A revised proposal asks for a fresh response. |
| Planner locks a time | An explicit **Lock this time** action asks for the **RSVP by** date, saves the chosen stretch or day, moves the Venture into **planning**, and offers **Share the date**. An early lock closes voting immediately. |
| Eligible invitee returns after lock-in | The same link shows the chosen time, **Count me in** or **Can’t make it**, and the **RSVP by** date. The Planner sees confirmed, declined, and pending attendance. Availability totals remain separate from RSVP totals. |
| **RSVP by** passes | A member who hasn’t answered **Count me in** or **Can’t make it** leaves the active Crew, and their spot opens. Their link shows the departure screen with **This Venture has departed.** and **Request to follow**. The Planner sees them as **Didn’t respond** and can **Let back in**, which restores their entry, earlier answers and private access so they can RSVP. Members who answered keep their entry. |
| New visitor arrives after joining closes | Show the departure screen with **Request to follow** and explain that the Planner can approve view-only access. Opening the link earlier did not reserve a spot. The message says why joining closed: a full Venture shows **This Venture has departed. All [limit] spots are filled.** Once **Opt in by** passes, it shows **Nothing ventured, nothing gained…** After an early lock, or once **RSVP by** passes without an RSVP, it shows **This Venture has departed.** A Venture that filled before its cutoff keeps the full-Venture message. |

**RSVP by.** Every locked or fixed date has an **RSVP by** deadline (fixed dates confirmed by Dot, December 12, 2026). The Planner sets it with **Lock this time**, or at launch for a fixed date. It defaults to seven days later and can’t fall later than three days before the Venture starts; when the Venture starts sooner than that allows, the deadline is the Venture’s start. The server enforces it in the Venture time zone.

**One RSVP for the whole Venture (D6).** **Count me in** and **Can’t make it** cover the whole locked Venture; a member can’t choose part of it. The Planner still sees the days each person offered while voting, as context. Opted-in members see the full Plan Board and itinerary, minus the Planner’s private contact data; Viewers get the redacted plan. Choosing some days is in the [Icebox](#count-me-in-for-some-days).

**Changing a locked date (D7).** The Planner can change a locked date with **Change the date** until the Venture starts, but not after it’s cancelled. It opens the same panel as **Lock this time**, with the new dates and a new **RSVP by** filled in under the same rules; the availability heatmap shows when the Venture had proposed dates, and any dates can be picked. Saving is one transaction, and a double tap changes it once. Memberships and availability are kept, and every RSVP goes back to pending. A member who lapsed under the earlier **RSVP by** stays lapsed until the Planner taps **Let back in**. Only after the change is saved, **Let your Crew know** opens the share menu with the new card and a message such as “Cabin weekend has a new date: Fri, Feb 5 – Sun, Feb 7. Count you in? Respond by Sat, Jan 23.” **Who** shows **Not shared yet** until it’s shared. Side plans follow the CHILD-03 review rule.

**Share the date.** One flow, with nothing to type:

1. The Planner taps **Lock this time** on a stretch or day. A short panel shows the dates and the **RSVP by** date, already filled in, with **Lock this time** and **Cancel**.
2. The server saves the lock, the deadline and the move to **planning** together. A double tap locks once. If saving fails, nothing changes and the panel says to try again.
3. Only once the lock is saved, the screen shows the locked card as the Crew will see it and one main button, **Share the date**. It opens the same share menu as **Invite your Crew** with the locked card and a message such as “Cabin weekend is on: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Sat, Dec 19.” The message and card come from the saved Venture, so the dates can’t disagree.
4. Until the Planner has shared once, **Who** shows **Not shared yet** with **Share the date**. Closing the share menu isn’t an error and keeps that reminder. After a share it reads **Shared**, with **Share again**.

It carries the original group link, so the first invitation in the chat opens the locked date too. Members who answered reach their own entry through private response access on that device, or **Manage my response** elsewhere, and a new visitor sees the departure screen because joining has closed. The card image gets a new address when the schedule changes, so a chat that saved the old card has to fetch the new one; whether each app does is checked on real phones in M3. Fixed-date launch and Date Lock-In use the same card and wording. Availability alone leaves attendance pending. To fix a wrong date, the Planner uses **Change the date** (D7, above), which resets RSVPs, asks for a new **RSVP by** and offers **Let your Crew know**.

**Example.** Maya submits availability for Friday and Saturday from 6–9 PM Pacific. Jules opens the link before cutoff but never submits, so no Crew entry exists for Jules. The Planner locks Saturday and Maya confirms through her private response access. Jules can request view-only access.

## View-only access

The Viewer’s action is **Request to follow**. ORIVOIR sends no Viewer invitations itself. The Planner can invite someone with **Invite to follow**, which opens the same share menu as **Invite your Crew** with the Venture’s follow link and a message such as “Follow Big Bear Weekend on ORIVOIR. Ask to follow and I’ll approve it.”

| How the Viewer arrives | What happens when they tap **Request to follow** |
|---|---|
| Follow link, shared by the Planner | The link opens the Venture’s follow page in the browser. Signed in, one tap on **Request to follow** submits the request and shows **Request sent**. Signed out, it works like the group link below. A follow link never joins anyone to the Crew. |
| Group link, already signed in | The group card identifies the Venture. One tap on **Request to follow** on its landing page submits the request from the current account. |
| Group link, signed out | The visitor selects **Request to follow** and enters their own email address. ORIVOIR emails them a private **Request to follow** button. Tapping it completes the original request without reentering their email or finding the Venture again. |

The Planner sees the pending request and can approve or decline it. Approval grants the signed-in account Viewer access. The Venture appears under **My Ventures → Following** on any signed-in device. The Viewer can read the shared plan. The Venture brief is for the crew and isn’t shown to Viewers. Home addresses and minors’ details are redacted before the data reaches their device. A redacted home address loses its coordinates too, and the Viewer sees no map for it. The Planner can revoke access, which removes the Venture from **Following** and denies future reads. Requesting to follow uses no Crew spot and records no RSVP.

**How the button works.** The invite card JSON supplies a title, a button label, and an `actionUrl`. For the email a signed-out visitor asks for, the server issues a random, expiring, single-use token tied to that email address, this Venture, and the follow request. ORIVOIR delivers the token inside the button’s HTTPS link. Tapping the button returns it to ORIVOIR for verification. Repeated taps create at most one pending request per account and Venture. If the link has expired, offer **Send a new link** for the same request.

**Sharing and previews.** **Invite your Crew** and **Share the date** always build the forwardable card with the group URL, and **Invite to follow** builds it with the follow URL. Keep private Crew and Viewer tokens out of group cards and preview metadata. Forwarding a **Request to follow** email can pass its live sign-in link to the next reader. A message preview or an automated email scan must leave the token usable and the request unsubmitted. If the app needs to confirm a human tap, show **Request to follow** on the landing page.

## Plan Board

Both schedule modes open the Plan Board. Show the title, duration and headcount, then dates or proposed dates. **Review dates** opens Date Decision while the schedule is open. Plan on relative days before lock and on calendar days in the Venture time zone afterwards. Open a single day by default and summarize open and decided counts on collapsed days. Keep displaced items available to move if a schedule shortens. **Whole Venture** holds entries that span days.

**Edit Venture** expands details in the header. Keep title, optional place and area, schedule, a single planning headcount and budget together. Reveal the time zone on request. Preserve earlier household counts. A headcount edit recalculates per-person estimates without changing opt-in capacity or RSVPs. The rules for [changing a locked date](user-stories.md#date-03) still apply. Keep **Print one-sheet** in the actions menu.

**+ Add to the Venture** opens a short menu on the current day or **Whole Venture**. Pick **Activity**, **Food**, **Flights**, **Transport**, **Other** or, on overnight Ventures, **Stay**. **What to bring** opens the list below. Each category supplies an editable question. Opening or dismissing it creates nothing. See the [prompt table](plan-board.md#decide-what-to-add).

- **Plan directly.** Type an answer and choose **Lock it in**. It goes straight on the itinerary. The Planner can complete the entire Venture this way without a single group decision.
- **Open a question.** Choose **Ask Collaborators for ideas** or enter an answer and choose **Share as an idea** to offer the first option. A title is enough. An optional time window, spending limit or note gives context. Active Crew can vote on open options. Only the Planner locks a choice. These controls send no invitation.

On an open question, show **+ Add an idea** to the Crew. It opens the **Add Idea** form for the Planner and approved Collaborators. Viewers never receive this action.

**Suggesting ideas as a Crew member.** When a member who isn’t a Collaborator taps **+ Add an idea**, nothing opens for writing. A screen over the board says **Only Collaborators can add ideas.**

- A guest sees **Log in or sign up** and **Return to the Venture as a guest**. **Log in or sign up** uses the email code, links their entry, and comes back to the same place on the board with **Send [Planner] a request to be a Collaborator?** ready. Nothing is sent until they tap it. Cancelling sign-in comes back the same way.
- A member who is logged in sees **Send [Planner] a request to be a Collaborator?** instead, or **Collaborator request sent** once they’ve asked, with **Return to the Venture**.
- **Return to the Venture as a guest** closes the screen and leaves them where they were, with nothing changed.
- Once the Planner taps **Approve**, **+ Add an idea** opens the form.

**Start a side plan** works the same way, with **Only Collaborators can start side plans.**

**Food** accepts any answer. Optional prompts cover **Potluck** (“Who’s bringing what?”), **Cook together** (“What should we make?”), **Order in** (“What should we order?”) and **Eat out** (“Where should we eat?”). Changing the prompt preserves the answer. **Add another dish** adds a separate entry. A potluck can also be a whole plan in a comparison. Only **Eat out** offers restaurant search.

**Stay** asks “Where should we stay?” for an overnight plan. A single card can compare a hotel, cabin, campsite or stay with friends and cover multiple nights. No stay is required.

### What to bring

From any day, **Whole Venture** or **Food → Potluck**, open one optional Venture-wide list for gear, dishes and supplies. The Planner adds a name and a positive whole quantity. **Shared gear** sets a group quantity. **Bring your own** sets a quantity per person. Neither creates an itinerary entry or starts a decision.

Active Crew, including the Planner, approved Collaborators and account-free Attendees, claim and release their own shared quantities. Show who is bringing what, the number still needed and **Covered** when none remain. Honor the first valid claim for the last unit. Refresh the others without overcommitting. Release a departing member’s claims. Only the Planner manages requests. Protect existing commitments from silent changes.

**My list** combines personal quantities and the member’s shares. Packed checks stay on that device. Viewers receive no list, names or claims. Invitations, previews, calendar feeds and analytics omit this information. Print shows item quantities without names or packing progress. Duplicating a Venture copies the requests with empty claims. See [BOARD-09](user-stories.md#board-09).

### Venture brief

The Plan Board is the Venture’s only planning view. A Planner can add context in a short brief and go straight to the itinerary without a questionnaire.

The brief sits at the top of the Plan Board so everyone suggesting ideas knows what the Venture is for. All three fields are optional:

- **What should it feel like?** One line, such as “Slow and cozy, lots of board games.”
- **Anything to avoid?** Such as “No seafood” or “Nothing over $40 each.”
- **Notes for the crew.**

Only the Planner edits the brief, and the form says the crew will see it. The Planner, Collaborators and Attendees see it. Viewers don’t, and it never appears on invite cards, group cards, link previews, emails or texts. When the brief is empty, the Planner sees **Add a brief** and nobody else sees anything. The print one-sheet shows only the feel line of a shared brief. Private drafts stay off print. A Venture imported from browser storage brings its earlier planning answers as a draft brief that only the Planner sees until they tap **Share with crew**.

A must-do such as “See a waterfall” can go straight onto the itinerary or start as a question with no options.

**Empty board.** Offer **Something to do**, **Something to eat** and a shortcut to **What to bring** until the list exists. Offer **A place to stay** only for an overnight plan. Starters open the same controls as **+ Add to the Venture** and disappear once there is a plan entry.

**Brief acceptance check.** Dot writes “No seafood” under **Anything to avoid?** for Big Bear Weekend. Maya, a Collaborator, and Jules, an Attendee, see it at the top of the Plan Board. Sam, an approved Viewer, doesn’t receive it, and no invite card, preview, email or text includes it. A one-evening Venture with no decisions offers **Something to eat**, **Something to do** and **What to bring**. It omits **A place to stay**.

### Suggestions and provider searches

Use one horizontally scrolling carousel of option cards per decision. Manual entry, provider links, and supported provider JSON all use the same editable **Add Idea** form and provider-independent card schema. Map recognized provider fields into that schema. An unfamiliar link can still be saved as the source, with the crew supplying any missing details. A title is the only required input. Optional fields include a note, place, source URL, proposed time, and estimated cost with currency and basis.

Show applicable dates and spending limits from Date Lock-In, the decision, and Budget without asking people to re-enter them. A proposed time or quoted cost belongs to the option. Pass date and budget constraints to providers where supported. Otherwise rank or flag results where available data supports a comparison. A whole-Venture budget provides context until a decision-specific limit is set. Start with provider links, using OpenTable for the dinner scenario. Deeper provider integrations depend on supported access.

**Find a table.** A **Food → Eat out** decision shows **Find a table** to the Planner and Collaborators. ORIVOIR builds the link itself. It opens an OpenTable search for the Venture's broad area and adds, where OpenTable's link supports them, the locked date, the decision's time window and the planning headcount as party size. Before the date is locked it searches by area alone. The search carries no names, contact details, Venture title, brief or invite links. Someone who finds a restaurant brings it back through **Add Idea**, like any other idea. **Find a table** sits beside manual entry and never replaces it. After Dot turns paid links on (D17), it is a paid link under the rules in [Paid booking links](#paid-booking-links).

**Where an idea came from.** Every option records its origin: `search` (found through a link ORIVOIR built, such as **Find a table**), `pasted`, `manual` or `ai` (a shared Gemini draft). ORIVOIR sets it; nobody is asked. When someone returns to the board after opening **Find a table**, the dinner card offers **Found something? Add it here** with **Add Idea** already open, and an idea added there is saved as `search`. **Find a table** sits beside manual entry, never above it, and the board never nudges anyone toward it.

### Support and decision lock

Each option open for voting has a 👍 support toggle. The Planner, Collaborators, and Attendees can give or withdraw support on any number of open options through their own Crew access. Support counts update independently of Venture RSVP. An unchecked box expresses no support signal. The Planner can lock a choice without waiting for votes.

On an open question, locking a choice moves it to the first position in the same carousel and gives it a **Locked in** label. Keep all other options in the carousel and support toggles active on every option open for voting, including the locked one. Support changes update counts without changing the locked choice or its first position. If the Planner explicitly locks a different choice, that choice moves first. The same decision card appears immediately in the day’s itinerary when the Planner locks an option. **Lock this option** is the only required action. The card carries the locked option’s details into the plan automatically.

**Lodging acceptance check.** For a Friday–Sunday Venture, the crew compares a hotel and a cabin on one card. The Planner locks the cabin at $360 total for both nights. The itinerary shows one stay covering Friday and Saturday nights. If the cabin is included in the shared budget, it contributes $360 once.

### Itinerary, time, and booking

- Show the exact time when known. Otherwise show the existing time window, such as **6–9 p.m.**, or **Time TBD** if no time has been set. The Planner can add or edit the exact time on the same card.
- Show the known location as text with an **Open in Maps** link, built from a Google Maps URL that needs no API key. When coordinates are known, a **Show map** control opens a map with the pin. Nothing map-related loads until someone taps **Show map** or **Drop a pin**.
- Take coordinates from the provider’s link or data when present, then from a pin the Planner drops or confirms (**Drop a pin** opens the map for this), and only then from a geocoder (implementation plan D11). The option records which of the three supplied its coordinates. Coordinates count as the address wherever an address is redacted.
- Invite cards, group cards, link previews, emails and texts never show a map. The print one-sheet shows the address and the **Open in Maps** link, with no map image in MVP v1.0.
- The Planner can optionally mark the locked option **Booked** on the same card. The Planner handles reservations and cancellations with the provider.
- If the Planner locks a different option, update the itinerary immediately and move the new choice to the front of the carousel. If the previous choice was marked **Booked**, show the Planner one reminder to check that reservation. Booking status stays with the option it describes.

**Acceptance check.** Maya, a Collaborator, adds a restaurant link under Saturday Dinner. Jules, an Attendee, gives a 👍 to two open options. The Planner locks one and it appears first. Jules can still swipe to another option and change their support. The locked option stays first and Jules’s RSVP stays as it was. The same Dinner card immediately appears in Saturday’s itinerary with the existing 6–9 p.m. window, the restaurant’s address with **Open in Maps**, and **Show map** when its coordinates are known. The Planner can optionally enter 7 p.m. or mark the restaurant **Booked**. If the Planner switches away from a booked restaurant, the itinerary updates and the Planner sees one reminder to check the old reservation.

## Paid booking links

ORIVOIR’s planned revenue path is commission from booking sites through **paid links**. The consumer core stays free. Paid links stay out of MVP v1.0 until Dot decides when to turn them on (D17 in the [implementation plan](implementation-plan.md#4-decisions-needed)). The route, links people paste, and the payee are open as D18–D20. The click-out measurement in rule 5 ships with the Plan Board in MVP v1.0 ([BOARD-07](user-stories.md#board-07)). [PAID-01 to PAID-03](user-stories.md#after-mvp-v1-0) hold the acceptance criteria for rules 1–4.

1. **Where paid links can appear.** Only on links ORIVOIR builds on a Plan Board decision, such as **Find a table** on a **Food → Eat out** decision, or as the booking link on an option in a decision: dining (**Food → Eat out**), lodging (**Stay**) and activities. Never on invite cards, group cards, Date Decision, Viewer emails, or any message ORIVOIR sends.
2. **Disclosure.** Every option card or search button with a paid link, **Find a table** included, shows a plain label next to the link, for example: “Paid link · ORIVOIR earns a commission if you book through it.” Don’t use “affiliate link” on its own. Show the same label on the print one-sheet. *This wording is a draft for Dot’s review, not legal advice.*
3. **Ranking stays neutral.** A paid link never changes the carousel order, support counts, the locked choice, Gemini draft cards ([PILOT-02](user-stories.md#pilot-02)), budget math, or which provider a search button opens. The Gemini prompt never includes commission data.
4. **Privacy.** Tracking parameters carry an opaque click ID only. No names, emails, phone numbers, Venture titles, dates or destination text. A search link such as **Find a table** may carry the area, date, time and party size the search itself needs, never as tracking data. The privacy policy (D14) must name every commission partner.
5. **Measure before monetizing.** Commission starts when someone opens a link ORIVOIR built, so measure that path from start to finish.
   - Opening **Find a table** or another ORIVOIR-built search link records a D15 **search opened** event (decision ID, decision kind, provider, member or account ID, timestamp; nothing else).
   - Opening a locked option’s source link records a D15 click-out event (option ID, decision kind, member or account ID, timestamp; nothing else). It shows whether groups book at all.
   - D17 reads the funnel: searches opened, ideas added with origin `search`, those ideas locked, and those marked **Booked** ([BOARD-06](user-stories.md#board-06)). The count of searches opened leads, because someone can book on the provider's site and never add the idea back; the later steps show that booking happens. The friends-and-family pilot gives a direction, not a forecast.

**Acceptance check.** Maya, a Collaborator, opens the locked cabin’s source link from the itinerary. The provider’s page opens. ORIVOIR records one event with the cabin option’s ID, the **A place to stay** decision kind, Maya’s account ID and the time, and nothing else. Her RSVP, her support and the cabin’s **Booked** mark stay as they were.

**Funnel acceptance check.** Jules, a Collaborator, opens **Find a table** on Saturday Dinner. ORIVOIR records one **search opened** event with the decision's ID, the `eat` kind, OpenTable, Jules's account ID and the time. Jules returns, taps **Found something? Add it here** and adds a restaurant, which is saved with origin `search`. Maya pastes a different restaurant link, which is saved as `pasted`. The Planner locks Jules's restaurant and marks it **Booked**. Neither origin changes the carousel order, support counts or the locked choice.

## Delegated planning · Child Ventures

A Collaborator can start a child Venture from the Plan Board to organize a plan for a subset of the crew. They become the Planner of that child Venture and own its schedule, choices, invitations, and RSVPs. The main Planner continues to manage the main Venture and its shared itinerary. When the crew only needs an activity headcount or a point person, a regular Plan Board card is enough.

### Launch and share

1. **Start a side plan.** Enter a title from the main Plan Board. A member who isn’t a Collaborator sees **Only Collaborators can start side plans.** first (**Only Collaborators add ideas**). Use the main Venture’s dates, time zone, and broad location as context. The child Planner can add a settled plan directly or use the existing date and option decision flows where needed. While the parent date is open, use its proposed dates. Once it is locked, verify that the child fits before adding it to the dated itinerary.
2. **Launch to the crew.** Require a signed-in Collaborator linked to an active Crew entry in the main Venture to start and launch a child Venture. The child Planner can invite a subset of the existing crew. Invitees open the side plan from the main Plan Board, where they're already recognized; ORIVOIR sends them nothing. Child RSVPs are independent of main Venture RSVPs.
3. **Offer it to the shared itinerary.** The child Planner can ask the main Planner to include the side plan. Launching to the subgroup can happen before this approval. After approval, the shared itinerary shows an optional plan summary that links to the child Venture. Child planning details are available to the child participants and the main Planner, subject to their access permissions.

### Ownership and lifecycle

- Store the child as a Venture linked to its main Venture. Authorize actions against the relevant Venture membership and role. Limit nesting to one level and invitations to the main Venture’s crew.
- Keep the child Venture as the source for the approved itinerary entry. Time, meeting point, and cancellation updates flow through the link. Cancelling a child Venture removes its entry from the shared itinerary and its linked cost from the main budget. Cancelling the main Venture cancels its child Ventures too ([Cancelling a Venture](#cancelling-a-venture)). If the main dates change, flag the child plan for its Planner to review and withhold it from the updated itinerary until its schedule fits.
- Track child costs in the child Venture. The main Planner can include an agreed child cost in the main budget through a linked entry that stays up to date and counts once.

**Acceptance check.** Six people RSVP to the cabin weekend. Jules launches Saturday kayaking and four crew members join. The main Planner approves kayaking for the shared itinerary. Jules moves it from 10 a.m. to 11 a.m., and the itinerary shows the new time from the child Venture. The weekend still has six RSVPs, kayaking still has four, and the shared budget counts any linked kayaking cost once.

## Plan Board · AI-assisted suggestions

When a Venture enters planning, the Plan Board shows what is settled and which decisions are still open. For an open venue decision, offer **Find dinner ideas** alongside manual entry. The same interaction can later support lodging or activities. The goal is to make it easier for the crew to plan a real-world Venture together.

1. The Planner can start from the Plan Board after connecting Gemini. A signed-in Collaborator can generate ideas if the Planner enables it for that Venture, including while their RSVP is pending.
2. ORIVOIR builds and sends the prompt in-app using the locked date and time, broad area, budget if known, and any preferences the requester adds. The preferences field starts with the Venture brief’s feel and avoid lines, which the requester can edit or clear before sending. Exclude crew names, contact details, private addresses and their coordinates, minors’ details, and invite links from automatically included context.
3. The backend calls the provider using the Planner’s connection and requests JSON matching a schema. Validate the response and render private draft cards with a name, location, reason it fits, and details that need checking. If the provider is unavailable, quota is exhausted, or the response is invalid, show an actionable message and keep manual suggestions available.
4. The requester can edit a draft and choose **Suggest to crew**. Only explicitly shared cards appear on the board. They use the same support toggles and lock-to-itinerary flow as manual suggestions. Generating or sharing ideas does not change RSVP status.

**Pilot connection.** Start with Gemini as an optional Planner feature. Only the Planner enters a Gemini Developer API key. Keep credentials server-side. Collaborator generation is off by default and can be enabled or revoked per Venture. Apply a Planner-controlled request limit and show usage. Generation uses the connected API project’s quota and billing. Ordinary assistant sign-in alone does not provide the required API access. Easier provider setup for broader release and support for additional providers remain open.

**Acceptance checks.** A signed-in Collaborator with Planner-enabled access can receive draft cards entirely inside ORIVOIR without copying a prompt or pasting a reply. Another invitee sees only cards explicitly shared with the crew. A Viewer cannot generate or post suggestions. A failed request creates no board cards, and manual entry works without a provider connection.

## Routing and data

These are proposed routes and data contracts. The implementation should map them onto the existing Vite, React, TypeScript and WILDSTROM CSS stack (hand-written CSS with no Tailwind; see the [design system](design-system.md)), adding Supabase in M1 and MapLibre GL JS with OpenFreeMap tiles in M5 (implementation plan D11, D12). GitHub Pages uses hash routing today. A future move to orivoir.com, hosted on Cloudflare (implementation plan D1), supports share previews.

| Surface | Proposed route | Access |
|---|---|---|
| Date Decision | `/ventures/:ventureId/dates` | Authenticated Planner |
| Plan Board | `/ventures/:ventureId/plan` | Planner and Collaborator access through signed-in membership. Attendees use their private response credential for eligible options, votes and gear claims. Approved Viewers have redacted read access without the brief or packing list. |
| Group invite | `/invite/:token` | Shared Venture link for joining while open or requesting to follow |
| Follow link | `/follow/:token` | Shared by the Planner from their own phone with **Invite to follow**. Opens **Request to follow** for the named Venture; the Planner approves access. |
| Manage my response | Proposed private member link | Scoped access to the member’s availability, RSVP, votes and gear claims |
| Following | `/my-ventures/following` | Signed-in account, with approved Ventures listed |

| Data | Required fields and behavior |
|---|---|
| Venture | Planner account ID, schedule mode, status, cancellation time (empty unless the Planner cancelled it; D22), time zone, cutoff, the outer span of the proposed dates, required opt-in limit (**Max crew opt-ins**), optional length (one day or evening, or a number of nights), and locked start and end or slot reference. **RSVP by** for a fixed or locked date. Venture brief (feel, avoid and notes) and whether the crew can see it yet. Launch time, empty while the Venture is a Planner-only draft. The decision featured by **Ask the Crew**. Store instants with timezone-aware timestamps. |
| Plan | Venture ID, title, length, optional proposed window, proposer, revision and whether it is the chosen plan. Every Venture starts with one plan and has at most one chosen. Decisions belong to a plan and sit on a relative day (Day 1, Day 2) or the whole Venture. |
| Plan support | Plan ID and Crew membership ID, unique as a pair, with the plan revision supported. Support for an earlier revision needs reconfirming. Kept separate from availability and attendance. |
| Proposed dates | Venture ID, stable slot ID, and the start and end dates of one unbroken run of proposed days. Striking a day out splits a run in two. The proposal spans at most 92 days. |
| Past Crew invitation | Venture ID, issuing Planner, source gathering, the recipient's account, pending/claimed/revoked state, nullable Crew membership ID and scoped token digest. Its destination comes from that account at send and is never shown to the inviting Planner. Crew invitations are shared by the Planner and leave no invitation record. |
| Invitation delivery | Past Crew invitation, status, attempts and provider reference. Retrying one failed delivery preserves the others. |
| Crew membership | Venture ID, collaborator ID, display name, role, account ID required for Collaborators and optional for Attendees, opt-in timestamp, Collaborator request time and outcome (pending, approved or not now), and active, removed or lapsed status. Lapsed means **RSVP by** passed without an RSVP; **Let back in** makes the entry active again. Store private response credentials securely and revoke access on removal. Leaving or removal from a main Crew also ends that person's child-Venture memberships. |
| Availability response | Crew membership ID, submitted timestamp, and the set of proposed dates the person can make, in the Venture time zone. A submitted empty set means **None of these work**. A missing submission means pending. Revising the proposal asks for a fresh response. |
| Attendance response | Crew membership ID, fixed or locked schedule version, and confirmed or declined status for the whole Venture. A missing response means pending. Changing the locked date resets every response to pending. |
| Gear item and claims | Venture, item ID, name, kind, quantity and revision. One shared quantity per item and active member. Check access, revision and availability together. No packed checks. |
| Follower access | Venture ID and authenticated user ID, unique as a pair. Status is pending, approved, declined, or revoked. |
| Past Crew consent | Venture ID of the shared gathering and account ID, unique as a pair, with granted and withdrawn times. An account is required. Checked when Past Crew is listed and again at send. |
| Past Crew block | Blocking account and blocked account, from **Don't invite me from this person again**. Blocked pairs never appear in each other's Past Crew lists or sends. |

Supabase owns authorization and timing. A server transaction checks join scope, Venture phase, cutoff, and capacity before creating a membership and its first response together. Updates check active membership, role, and the relevant phase. Private response credentials authorize only the member’s own responses and support on options open for voting. Adding suggestions or starting child Ventures requires a signed-in Collaborator or Planner with access to the Venture. Locking the date and switching to planning happen atomically. Realtime updates Planner counts. The invite page reloads state when reopened and handles a stale submission by showing the current phase. Account membership and server-side redaction govern Viewer reads.

Launch records the Venture atomically, and repeated taps resume the same launch. Sharing happens on the Planner’s device and writes nothing. Only an explicit guest response updates attendance. The server lapses unanswered members when **RSVP by** passes. ORIVOIR sends only Past Crew invitations (CREW-10), to accounts that consented, through a worker with server-held provider credentials. Build order, source licenses and test cases are in the [Crew invitations engineering guide](crew-invitations.md).

## MVP acceptance checks

- Save a budget of $150 per person with four people, change the headcount to six, and reopen the Venture. The Budget pill still shows **$150 per person**. If a group estimate is shown for six people, it is $900. A budget entered as **$600 total** continues to show **$600 total** after the same headcount change. A legacy total displays as a total.

- On the homepage, **Start a Venture** opens **Set the Scene**.
- The wizard presents **Set the Scene → Schedule → Crew → Budget & Launch**. Launch needs **Max crew opt-ins**. The final action stays on that screen after **Skip for now** and reads **Launch Venture**. After launch, **Invite your Crew** is the one action for inviting people.
- A signed-out Planner can authenticate and return to the same draft and preview.
- **Invite your Crew** opens the phone’s share menu with the message and the group link. On a computer, ORIVOIR’s menu offers **Copy invite** first, then **More apps** where the computer has a share menu, and **Email**. ORIVOIR sends nothing and records no recipient. Replaying a launch request or a submitted reply preserves one Venture and one membership per respondent.
- The Venture card shows only the title, dates, deadline and Planner’s first name, in the Planner’s theme, with its waves clear of all text, and links only to the group URL. A link preview consumes no spot or credential. Submitting without a name asks for one; a name already in use suggests an initial without blocking.
- Two people with the same name can join without accounts. Each can edit only their own response. Reopening the group link in the same browser restores the existing membership. The private manage link restores it on another device.
- An Attendee can submit availability, RSVP, and give or withdraw a 👍 on an option open for voting without an account. Adding an idea or starting a child Venture requires a signed-in Collaborator, which takes the Planner’s approval. Linking an account using the Attendee’s private response credential preserves their Crew entry, spot, availability, RSVP, and votes.
- Linda logs in on the invitation, answers, and taps **Send Dot a request to be a Collaborator?**, which becomes **Collaborator request sent**. Dot sees Linda at the top of **Who**, above members who didn’t log in, and **Linda wants to be a Collaborator** with **Approve** and **Not now**. Linda can’t add an idea until Dot taps **Approve**, then can, with every earlier answer kept. **Not now** tells Linda nothing and leaves **Approve** on Linda’s row.
- Jules, a guest, taps **+ Add an idea** on Saturday Dinner and sees **Only Collaborators can add ideas.** before writing anything. **Return to the Venture as a guest** leaves Jules on Saturday Dinner with nothing changed. **Log in or sign up** brings Jules back to Saturday Dinner, logged in and linked to the same entry, with **Send Dot a request to be a Collaborator?** ready and unsent. A Viewer doesn’t see **+ Add an idea**.
- With six spots and five active Crew members, two simultaneous new submissions produce exactly one successful opt-in. An open or preview consumes no spot. Existing Crew can still vote until cutoff and RSVP after lock.
- Removing a Crew member revokes their access, drops their responses from active counts, and makes a spot available if joining is still open. Raising the limit also frees capacity while joining is open.
- A stale voting tab cannot submit after the cutoff or after an early lock. Extending the cutoff before lock reopens eligible voting and allows new joins where capacity permits.
- With zero replies, partial replies, or tied results, date selection remains pending on the Plan Board until the Planner explicitly locks a time.
- The Planner proposes June 4–14, 2027 and strikes out June 9. The invite shows the three weeks of June that hold proposed days. June 1–3, June 9 and June 15–19 show the red X and can't be selected. A guest taps **Available every day**, then June 12, and the answer saves as June 4–8, 10, 11, 13 and 14.
- With a length of 2 nights, four people who picked June 11–13 and one who picked only Saturday, June 12, show **4 for all 3 days · 1 for Saturday only** for that stretch. Five people are available on Saturday. If the Saturday-only guest adds Friday and Sunday while voting is open, the stretch shows **5 for all 3 days**. Adding days from another proposed range edits the same answer and Crew entry.
- Eligible invitees can RSVP on the same link. Offering days, for all of a stretch or part of it, leaves attendance pending until the person RSVPs to the locked dates.
- Given the same Venture and settled schedule, fixed-date launch and Date Lock-In produce the same card and message. **Share the date** reuses the original group URL, and each member who answered reaches their own entry. An unjoined visitor sees the departure screen after lock. **Share the date** appears only after the lock is saved. A dismissed share leaves the schedule locked and **Who** showing **Not shared yet**; a double-tapped lock locks once.
- **Lock this time** on Saturday, December 12 offers **RSVP by** Saturday, December 19 by default and allows no date later than three days before the Venture starts. When it passes, a member who hasn’t RSVPed sees **This Venture has departed.**, shows as **Didn’t respond**, and their spot opens. **Let back in** restores their entry and lets them RSVP.
- Linda offered only Saturday while voting, and the Planner locks Friday to Sunday. Linda sees **Count me in** and **Can’t make it** for the whole Venture, with no way to pick days; the Planner still sees that she offered Saturday.
- The Planner changes a locked January 22–24 to February 5–7 with **Change the date**. Every RSVP is pending again, with a new **RSVP by**; memberships and availability are unchanged. **Let your Crew know** appears only after the change is saved and opens the share menu with the new card. A double tap changes it once, and a cancelled Venture offers no **Change the date**.
- The Venture brief reaches the Planner, Collaborators and Attendees on the Plan Board and never a Viewer, an invite card, a preview, an email or a text. An imported Venture’s earlier answers stay a Planner-only draft until the Planner taps **Share with crew**.
- A Planner locks a walk and a picnic without opening a vote. Both appear once on the itinerary. An optional **Food → Potluck** question lets a Collaborator propose a dish and an Attendee vote independently of their RSVP.
- Two Crew members claim four chairs between them. Releasing one shows one still needed. Two concurrent requests for the last chair produce one success. A Viewer receives no list. A printout contains no claimant names.
- A follow link shared with **Invite to follow** opens **Request to follow** and never joins the Crew. A preview of a **Request to follow** email leaves the request unsubmitted. In the ordinary one-tap flow, selecting the email button shows **Request sent** without code entry. Tapping it twice creates one pending request and takes no Crew spot.
- A signed-in visitor can request to follow from a forwarded group link in one tap. A signed-out visitor completes the same request from a private link sent to their own inbox. A pending request grants no plan access. Approval makes the Venture visible under **Following** on another signed-in device. Revocation blocks direct access as well as removing the listing.
- A Viewer cannot mutate a plan or receive redacted fields. Existing repository tests remain passing as the feature is implemented.

## Remaining ideation

| Area | Next decision |
|---|---|
| Messages from ORIVOIR | ORIVOIR sends no Crew or Viewer invitations (D4). Revisit only for messages a person requests for themselves, such as a date-update email, with consent recorded. Reminders come from each person’s own calendar app ([Calendar reminders and Planner nudges](#calendar-reminders-and-planner-nudges), D21). Cancelling a Venture and its **Let your Crew know** card are decided ([Cancelling a Venture](#cancelling-a-venture), D22). Decide before M8 where **Past Crew** sits beside **Invite your Crew**. |
| Transit | Specify chained Plane, Car, Ship/Cruise, and Train/Bus legs, including the 90-minute Shared Transfer Window. |

Use ORIVOIR’s WILDSTROM design system throughout: dark navy, layered teal and sage graphics, gold primary actions in the Storm theme, and compact pill controls. Daylight uses Meadow: luminous surfaces, clover accent and buttercup primary action. Both themes share compact Venture cards with 14px Fraunces 300 titles and a static 2px Horizon Edge only on the Next Venture. Scheduling method selection uses In planning colors, not confirmation green. Exact tokens and rules are in the [design system](design-system.md). The north star remains **Completed Shared Ventures per Active Household**.

## Pilot targets

**R1 · Fill at least 55% of Crew spots.** Divide active spots filled in **Who** ([CREW-05](user-stories.md#crew-05)) by **Max crew opt-ins** ([LAUNCH-04](user-stories.md#launch-04)). Eleven of twenty meets the target. The Planner shares links privately, so ORIVOIR cannot count everyone who received one. A headcount edit, a vote or a gear claim does not fill a spot.

**R2 · Repeat use.** At least 35% of Planners start another Venture within 45 days.

## Shared Budget journey

The Planner signed off on this journey on November 18, 2026.

1. **Set a target.** Offer the optional target in **Budget & Launch**, after **Crew**. The existing planning header displays the saved basis as **$150 per person** or **$600 total**. If skipped, show **+Set budget**. Every state opens the Budget view, and the Planner can add or edit the target there.
2. **Compare options.** Plan Board cards show price and basis when known. Unselected suggestions stay out of the running cost. When the Planner replaces a $360 cabin with a $480 option, preview **Adds $120 to the plan**. After selection, the replacement contributes once.
3. **Track selected costs.** An estimated price joins the running cost when its option is selected. Confirming the agreed or booked amount replaces the estimate for that item. Show **Cost TBD** for unknown selected costs and count a cost explicitly marked **Free** as $0. Show how far known costs exceed the target even when other items are pending.
4. **Use the planning headcount.** Use the planning headcount shown in **Edit Venture** and **Who** and display the count used. A per-person line can override quantity, such as four tickets for six people. An estimated per-person line using the default count recalculates when headcount changes. Confirmed bookings retain the recorded price and booked quantity. If four booked tickets cover a six-person crew, show **4 tickets confirmed** and surface the difference when all six were expected to participate.
5. **Share what the plan covers.** Count selected costs the crew agrees are part of the budget, regardless of who pays. Show other tracked costs separately when excluded, such as individually arranged transit. State the scope beside the rollup. Show the crew an **average per person** based on the displayed planning headcount and scope. Individual costs can differ.
6. **Read completion from the costs.** Once every included selected cost is confirmed, show **All selected costs confirmed** with the confirmed total. While incomplete, show the running cost, the confirmed portion, and outstanding **Cost TBD** items. The MVP has no separate budget finalization action.

**Cabin weekend.** Four people at $150 per person have a $600 target. A $360 cabin and a $25-per-person activity produce a $460 running estimate with dinner still TBD. At six people, the target becomes $900 and the estimate becomes $510. The pill still reads $150 per person. Confirm the cabin at $390, the activity at $150, and dinner at $180. The final view shows $720 confirmed and a $120 average per person for six.

### Budget acceptance checks

- A Venture launched without a target can select and confirm costs. The Planner can set the target later from **+Set budget**.
- Swapping options replaces the old cost. Confirming a cost replaces its estimate exactly once. Free and unknown costs remain distinguishable.
- Headcount changes recalculate per-person targets and estimates that use the default quantity. Fixed totals, overridden quantities, and confirmed bookings retain their saved values.
- A separately paid cost can count toward the budget when included. Excluded costs stay outside the running total and per-person average, with the scope visible to the crew.

## Icebox

### Roll the dice for a date

- In Date Decision, the Planner enters dates or selects existing date options to include in the draw.
- Tapping the dice button randomly selects one date from that list. The Planner can then lock the result using the existing date lock action.
- When the Planner locks the result, save that it was picked by the dice and show a red dice icon beside the locked date. Give the icon the accessible label **Chosen by dice**.

### Count me in for some days

- After the lock, a member could RSVP for only some of the locked days. Parked by Dot on December 11, 2026 (D6): in MVP v1.0 an RSVP covers the whole Venture.
- Decide before building: whether a member coming for some days still takes one full spot under **Max crew opt-ins**; whether a per-person cost on a single day counts only the people there that day while the **average per person** stays over the planning headcount; and how **Who** and the Planner’s totals show it, such as **Linda · Going Saturday**.

### Photos on Past Ventures

- After a Venture ends, its Crew can upload photos to it. They show when someone reopens the Venture from their past Ventures.
- Decide before building: who sees the photos (the Venture’s own Crew, and whether Viewers ever do); photos of children, since ORIVOIR collects no children’s details and Viewers never see minors’ details; removing location data from photos, which can reveal a home address; who can remove a photo; and storage limits and cost.

## Revision history

| Version | Date | Change |
|---|---|---|
| 0.1 | November 18, 2026 | Captured the creation flow, hard availability cutoff, explicit date lock, guest RSVP, and account-linked view-only access. |
| 0.2 | November 18, 2026 | Added in-app AI suggestions, structured draft cards, crew sharing, and the Gemini pilot connection. |
| 0.3 | November 18, 2026 | Defined expandable days, decision and option cards, inherited planning constraints, provider links, and continued support voting after lock. Updated the optional Gemini pilot to use Planner connections. |
| 0.4 | November 18, 2026 | Made locking an option update the itinerary immediately and defined optional time, map, and booking behavior. |
| 0.5 | November 18, 2026 | Preserved the original budget amount, currency, and basis so the Budget pill stays accurate when headcount changes. |
| 0.6 | November 18, 2026 | Recorded Planner sign-off on the Shared Budget journey, including cost scope, headcount, and confirmation. |
| 0.7 | November 18, 2026 | Reordered the wizard to Set the Scene → Schedule → Crew → Budget & Launch. Kept launch on the final screen when Budget is skipped and updated the Plan Board pill to **+Set budget**. |
| 0.8 | November 18, 2026 | Added a dice button for random date selection to the icebox, with a red dice flag on dates locked from the draw. |
| 0.9 | November 18, 2026 | Added delegated planning through child Ventures, including launch permissions, separate RSVPs, and main Planner approval for shared itinerary placement. |
| 0.10 | November 18, 2026 | Documented the existing homepage hero, copy, and **Start a Venture** entry into the creation wizard. |
| 0.11 | November 18, 2026 | Defined shared Venture links, account-free Crew opt-in, private response access, optional capacity, and Planner removal. |
| 0.12 | November 18, 2026 | Updated the MVP roles to Planner, Collaborator, Attendee, and Viewer. Defined account requirements, account-free support votes, and Crew entry continuity when an Attendee becomes a Collaborator. |
| 0.13 | November 20, 2026 | Added **A place to stay** to the Plan Board’s **Add to plan** list and defined how one lodging decision covers multiple nights. |
| 0.14 | November 20, 2026 | Recorded the founder’s vision for friends and family to plan adventures together effortlessly. |
| 0.15 | November 20, 2026 | Added partial availability to the first Date Decision reply, with whole-window and per-day counts and a separate RSVP after Date Lock-In. |
| 0.16 | November 20, 2026 | Date Lock-In resends the standard fixed-date RSVP invitation through the Planner’s usual sharing flow using the original group link. |
| 0.17 | November 21, 2026 | Added one-tap **Request to follow** from a private email, the signed-in and signed-out group-link journeys, and account-free personal RSVPs. |
| 0.18 | November 21, 2026 | Made one-tap, contact-based Crew invitations the primary flow. Specified private SMS/email cards, the group-link alternative, Planner-only contact details, delivery recovery, and the fixed-date resend to eligible Crew. |
| 0.19 | November 22, 2026 | Added paid booking links as the planned revenue path, with placement, disclosure, ranking and privacy rules, and click-out measurement in M5. Replaced Mapbox with MapLibre and OpenStreetMap tiles; maps load only on tap; coordinates come from the provider or a Planner pin before any geocoder; coordinates follow address redaction. |
| 0.20 | November 22, 2026 | Made the Plan Board the only planning view. Added a Venture brief (feel, avoid, notes) that the Planner edits and the whole crew sees, never Viewers or messages; starter decisions on an empty board; must-dos as decision cards; Gemini preferences pre-filled from the brief. |
| 0.21 | November 22, 2026 | Recorded the stack and accent as built (D12): WILDSTROM CSS with no Tailwind, and gold primary actions in the Storm theme. |
| 0.22 | November 23, 2026 | Approved early planning, alternative plans, duration-first scheduling, contextual accounts and consent-based Past Crew invitations. |
| 0.23 | November 23, 2026 | Committed all four planning and Past Crew stories to MVP v1.0. |
| 0.24 | November 23, 2026 | Gave the departure screen a message for each way joining closes: the kind full-Venture message, **Nothing ventured, nothing gained…** once **Opt in by** passes without a response, and **This Venture has departed.** after an early lock. |
| 0.25 | November 23, 2026 | A single day or evening can run past midnight: an end time earlier than the start time ends the next day, and every place the times appear says "(next day)". |
| 0.26 | November 23, 2026 | Planning-together data rules: drafts stay Planner-only until launch; plans, relative days and plan support; Past Crew consent requires an account; **Don't invite me from this person again** on Past Crew invitations; the inviting Planner never sees Past Crew contact details; leaving the main Crew ends side-plan membership. |
| 0.27 | November 26, 2026 | Decided how the Crew gives availability (D5): calendars of the Planner's proposed dates, showing only the weeks that hold them, with a red X on days that aren't proposed; tap days, a range, or **Available every day** and then the days they can't make. The length is **One day or evening** or **N nights**, and a stretch can start on any proposed day. Stretch summaries read **4 for all 3 days · 1 for Saturday only**. |
| 0.28 | December 1, 2026 | Dot decided that ORIVOIR builds a **Find a table** link on **Where to eat** decisions, an OpenTable search with the area and, where supported, the locked date, time window and party size, and that it is monetized: dining joins lodging and activities as a paid-link category, under the existing D17 gate, label, neutrality and privacy rules. Dot also decided to measure the revenue path: options record their origin (`search`, `pasted`, `manual`, `ai`), **Found something? Add it here** marks ideas found through **Find a table**, a **search opened** event joins the BOARD-07 click-out, and D17 reads the funnel from searches opened to **Booked**. |
| 0.29 | December 2, 2026 | D12 / LAUNCH-01: Dot approved the Meadow visual direction, shared compact Fraunces 14/300 cards, Horizon Edge, and planning amber for scheduling method selection. No behavioral or milestone changes. |
| 0.30 | December 3, 2026 | Dot decided that ORIVOIR sends no invitations, neither texts nor invite emails (D4). **Invite your Crew** shares the Venture’s group link and card from the Planner’s own phone through the device share menu (Messages, WhatsApp, Mail, Copy). It replaces contact selection, personal SMS and email invitations, delivery retries and **Send date to N**; **Share the date** sends the locked card to the same chat. The card follows the Planner’s theme and date format. Locked and fixed dates get an **RSVP by** deadline: seven days by default, no later than three days before the start. Missing it shows **This Venture has departed.** and opens the spot, and the Planner can **Let back in**. Later the same day, Dot required **Max crew opt-ins**, asked for computer sharing that works with any app (**Copy invite** first), asked for a simple, guarded **Share the date** flow, made the Viewer invitation a share (**Invite to follow**), and labeled the name field **Enter your name or log in**, with **log in** as a link to ORIVOIR’s log in or sign up screen. Members who logged in are listed first for the Planner, and becoming a Collaborator now takes the Planner’s approval of a request (**Send [Planner] a request to be a Collaborator?**). |
| 0.32 | December 4, 2026 | Dot set how the Venture card fits long content so no text reaches the waves: the title shrinks and uses at most two lines, dropping to one line with “…” when the dates need the room (Dot, December 10), at most two proposed date ranges show (the Planner’s first two, Dot, December 10), any more become one **+N more** chip (one range and **+N more** when two don’t fit on a row), and card dates use the short form. The Daylight title also carries a faint glow, matching the approved mockup (design system section 9). **+N more** is Claude’s wording. |
| 0.31 | December 3, 2026 | Dot set how members who aren’t Collaborators meet Collaborator-only actions. **+ Add an idea** (renamed from **Suggest an idea**) shows for everyone in the Crew but Viewers. Tapping it, or **Start a side plan**, opens a screen before anything is written: **Only Collaborators can add ideas.** with **Log in or sign up** and **Return to the Venture as a guest**, or the Collaborator request for someone already logged in. Log in comes back to the same place with the request ready and unsent. Guests no longer draft an idea before signing in, so nothing waits for approval or gets lost. The pending request now reads **Collaborator request sent** (Dot’s wording). Dot added **Photos on Past Ventures** to the icebox, and ruled that no illustration on the Venture card crosses its text. The card’s illustration became layered waves lit by the title and dates, with no sun, and its locked dates were set close to the size of the proposed dates. |
| 0.33 | December 10, 2026 | Dot decided D21: reminders come from each person’s own calendar app, and ORIVOIR still sends nothing (D4). The invitation offers **Subscribe** (a Venture calendar feed) or **Add to calendar** (a file) as soon as it opens, before anyone answers, with alarms before **Opt in by**, the locked dates and **RSVP by**. The Planner gets Planner-only calendar events and a nudge card with **Send a reminder**: fixed messages through the same share menu as **Invite your Crew**, one group reminder before the lock, members named before **RSVP by**, and **Let your Crew know** after a date change. ORIVOIR fills in no recipients and keeps no phone numbers. New stories CREW-11 and CREW-12 (M4), so MVP v1.0 has 48 stories. |
| 0.34 | December 11, 2026 | Dot decided D22: only the Planner can cancel a launched Venture, after a confirmation that lists any **Booked** options, and it can’t be undone. Cancelling the main Venture cancels its child Ventures. **Let your Crew know** opens with fixed messages through the share menu. Links show **[Title] was cancelled.** without the plan, the card shows **Cancelled**, every answer is refused at the server, and the calendar feed keeps the events marked cancelled, without alarms, until the original end date. The Venture stays read-only for the Planner, never feeds **Past Crew**, and its deletion follows the privacy policy’s retention rule (D14). New story CREW-13 (M4), so MVP v1.0 has 49 stories. |
| 0.35 | December 11, 2026 | Dot decided D14's open questions: no age rule for accounts; Ventures are kept until deleted, and a cancelled Venture is deleted 90 days after its original end date once the cleanup job exists; anyone can delete their own account in R1 (CREW-14); the fonts are self-hosted before R1; the policy and terms live at orivoir.com/privacy and /terms. The privacy policy draft is in `docs/legal/privacy.md`. |
| 0.36 | December 11, 2026 | Dot decided D6 and D7. D6: an RSVP covers the whole locked Venture, and responders can’t choose part of it. **Count me in for some days** moved to the Icebox. The Planner still sees the days each person offered, and opted-in members see the full Plan Board and itinerary, minus the Planner’s private contact data. D7: the Planner can change a locked date with **Change the date**; memberships and availability are kept, every RSVP resets to pending with a new **RSVP by**, and **Let your Crew know** shares the new date. Partial attendance and rescheduling leave *Remaining ideation*. Claude drafted **Change the date** and the date-change message. |
| 0.37 | December 12, 2026 | Dot decided three PRD v0.30 follow-ups. The invitation page follows each visitor’s device light or dark setting, while the Venture card keeps the Planner’s theme (over matching the Planner’s theme). Fixed-date launches keep **RSVP by**, the same as a lock. The RSVP actions are Dot’s wording, **I’m in for [dates]** and **Sadly, I have to miss this one.**, replacing **Count me in** and **Can’t make it** everywhere (Claude’s reading that they apply after a lock too), with **Log in or sign up to save this Venture** under them (Claude’s wording for Dot’s “log in or sign up to follow/save”). The card’s **Count you in? Respond by: [RSVP by]** is unchanged. |
| 0.38 | December 12, 2026 | Dot went back to the earlier RSVP wording: **Count me in** and **Can’t make it**, replacing v0.37’s **I’m in for [dates]** and **Sadly, I have to miss this one.** everywhere, before and after a lock. From a mockup, she set the invitation page’s layout (see *The invitation page*): the wordmark on top, the Venture card on the page with **[Planner] invited you to** and drifting waves, no repeated place or spot count, one text inset, and a boxed name field with the card’s radius. **Log in or sign up to save this Venture** is removed; the label’s **log in** is the only log in link. |
| 0.39 | December 12, 2026 | D8 and [BOARD-01](user-stories.md#board-01) through [BOARD-09](user-stories.md#board-09). Both schedules open one board. The Planner can lock an itinerary without a vote, ask for ideas, edit details inline and organize Food and gear. Defined shared claims, personal packing and privacy. Aligned the R1 target with filled Crew spots. |
| 0.40 | December 12, 2026 | Dot added Google sign-in to R1 (over keeping only the email code until after R1, Claude’s recommendation). The log in or sign up screen offers the email code, with **Continue with Google** under it; both reach the same account for the same email address. ORIVOIR asks Google only for the email address, name and profile photo, and the name and photo are suggestions on the sign-up step that the person can change. Other providers (Apple, X, Facebook) are not planned; Instagram can’t be offered because Meta doesn’t allow it as a sign-in. Dot also put log in and sign up on the invitation itself, account first (see *The invitation page*): **Continue with Google** and **Log in or sign up with email** under the card, then **or just answer** and the name field, now labeled **Give [Planner] your name** (Dot’s wording), replacing **Enter your name or log in** and its inline **log in** link. Claude recommended answer first. (Numbered after v0.39, the Plan Board, which was open when this was drafted.) |
