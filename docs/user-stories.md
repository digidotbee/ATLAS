# ifcancan user stories

**Journey 1 · MVP v1.0 · December 12, 2026**

The 52 MVP stories follow a Planner and their crew from a rough idea to a locked date, a shared itinerary, and a confirmed budget. They cover the free consumer core and the optional Gemini pilot. Planning together includes FLOW-01 through FLOW-03 and CREW-10 in MVP v1.0. Three more stories, PAID-01 to PAID-03, record the paid-link rules for after MVP v1.0 and are counted separately. The bullets under each story are its acceptance criteria. [ifcancan Living PRD v0.40, December 12, 2026](prd.md) · [Crew invitations engineering guide](crew-invitations.md)

| Journey | Stories | Source sections in the PRD |
|---|---|---|
| [Launch a Venture](#launch-a-venture) | LAUNCH-01 to 06 | Homepage entry · Creation wizard · Roles and accounts |
| [Join and manage the Crew](#join-and-manage-the-crew) | CREW-01 to 09, CREW-11 to 15 | Crew opt-in and sharing · Calendar reminders and Planner nudges · Cancelling a Venture · Roles and accounts · Date Lock-In · MVP acceptance checks |
| [Choose a date and confirm attendance](#choose-a-date-and-confirm-attendance) | DATE-01 to 04 | Date Lock-In · Routing and data · MVP acceptance checks |
| [Follow a Venture](#follow-a-venture) | VIEW-01 to 03 | View-only access · Roles and accounts |
| [Build the shared itinerary](#build-the-shared-itinerary) | BOARD-01 to 09 | Plan Board · What to bring · Venture brief · Suggestions and provider searches · Support and decision lock · Itinerary, time, and booking · Paid booking links |
| [Track the shared budget](#track-the-shared-budget) | BUDGET-01 to 06 | Budget amount and basis · Shared Budget journey · Budget acceptance checks · Ownership and lifecycle |
| [Organize a child Venture](#organize-a-child-venture) | CHILD-01 to 03 | Delegated planning · Child Ventures |
| [Find dinner ideas with Gemini](#find-dinner-ideas-with-gemini) | PILOT-01 to 03 | Plan Board · AI-assisted suggestions · Pilot connection |
| [Planning together](#planning-together) | FLOW-01 to 03, CREW-10 | Planning together · Roles and accounts · Child Ventures |
| [After MVP v1.0 · gated by D17](#after-mvp-v1-0) | PAID-01 to 03 (not counted in the 52) | Paid booking links |

## Launch a Venture

The wizard follows **Set the Scene → Schedule**, then launches to the Plan Board (PRD v0.41). The design target is under 90 seconds. Travel-only fields stay out of casual Ventures.

In every story, a part that expands or collapses uses the one expanding motion in [design system §10](design-system.md#10-motion) (Dot, December 26, 2026), new parts included.

<a id="launch-01"></a>

### LAUNCH-01 · Start with a rough idea

As a Planner, I want to start with just an idea so I can bring people together while the details are still open.

- Before my first Venture, **Home** says what the app does and how: a printed picture, **Can we…?**, one sentence, **Plan something**, and three pictured steps under **How it works** (PRD v0.75). Once I have Ventures, **Home** opens with **Next up**, the next one’s slide and **Open it**.
- **Plan something**, or **Start a Venture** once I have one, opens **Set the Scene**. I enter a destination, a spot, or a vibe, and it becomes the title on the card my friends will get as I type. **Where?** is optional (PRD v0.81).
- I can tap **Add a photo** in that card’s window (PRD v0.104). It stays in my browser, through log in too, and is uploaded only when I tap **Launch Venture**. If the upload fails, my Venture still launches and its Plan Board offers the photo again.
- Home shows the volume as a whole number, such as **VOL. 103** for version 0.103. On the Plan Board I see **Adventure planner** beside the wordmark, with **All Ventures** and **Settings** one row below. I find the Venture’s menu beside **Edit Venture**.
- The masthead moves until I tap it, and stands still when my device asks for less motion.
- **Also coming up** lists the others as rows with a small printed picture, soonest first; **View all** opens **Ventures**, where each row has its actions menu. A Venture that is over is never **Next up**; it’s under **Past** on **Ventures**. What's chosen is sky. See the [design system](design-system.md).

<a id="launch-02"></a>

### LAUNCH-02 · Use a date I already know

As a Planner who has picked a date, I want to enter it directly so the crew can start planning what to do.

- **Set a date** supports a single day or evening with optional start and end times, as well as a multi-day Venture.
- On a single day or evening, an end time earlier than the start time means the Venture ends the next day. The schedule step, the invite card, the Venture list, the dates view and the print one-sheet all say "(next day)". A multi-day Venture whose end date is its start date still needs an end time at or after the start time.
- Launching with fixed dates opens the Plan Board in **planning**. The **Set a date** invitation shows the Venture title, the date or range, and any set times in the Venture time zone. It asks the recipient to RSVP with **Count me in** or **Can’t make it**, with no dates to pick, before **RSVP by**.

<a id="launch-03"></a>

### LAUNCH-03 · Ask the crew to help pick a date

As a Planner with flexible dates, I want to propose dates and a deadline so I can compare times people can make.

- **Set for date decision** asks for the length first, and it's optional: **One day or evening**, or **N nights**. Then I propose dates: one or more ranges, with single days struck out where they don't work.
- Launch needs at least one proposed day, and the proposal spans at most 92 days. With a length set, at least one unbroken run of proposed days must hold a stretch of that length.
- **Pick your dates by** is required. I can choose 24 hours, 3 days, or a custom deadline. The deadline appears on the invite preview.
- Launching opens the Plan Board in **voting**, with **Review dates** available. The Venture card and the group link ask for availability by **Pick your dates by**.
- After launch, **Change proposed dates** on **Review dates** edits the same proposal. When **Save proposed dates** changes the days, the length or **Pick your dates by**, I return to the Plan Board, where **Let your Crew know** shares the link with "[Title] has new dates to choose from. Pick the ones that work for you by [the deadline]." if my Crew may already have the link; **Not now** leaves **New dates · Not shared yet** until I share (PRD v0.57). Answers already given are kept, and added days are asked about ([DATE-02](#date-02)).
- If I have the Venture open in two tabs or on two devices, an older one never saves over a newer version, so it can't reopen a locked date, reset RSVPs or lower **Max crew opt-ins**. It loads the newer version and tells me my last change wasn't saved (PRD v0.76).

<a id="launch-04"></a>

### LAUNCH-04 · Set a capacity and a planning headcount

As a Planner, I want to distinguish how many people can opt in from how many I expect to attend so I can plan for people who will never fill out an invite.

- **Max crew opt-ins** counts people who submit their first response through the group link. Sharing the invitation uses zero spots. The limit is required before the group link is first shared or copied, because the link can be forwarded beyond the people I meant. **Invite your Crew** asks for it the first time; launch doesn’t.
- On the Plan Board, **Add adults and children**, collapsed under **Invite your Crew**, sets the optional planning headcount, which includes me and people attending without a response. It starts at one adult and no children, unless I set other usual numbers in **Family profile** (PRD v0.69). Leaving it closed blocks nothing. A named roster is optional.
- On the board, **Edit Venture**, beside **Invite your Crew**, keeps the title, optional place and area, schedule, headcount and budget together. The time zone opens on request. I can change the headcount without losing stored household counts or changing capacity and RSVPs.

<a id="launch-05"></a>

### LAUNCH-05 · Sign in and launch to the board

As a Planner, I want to launch as soon as I know what and when, so I can invite my Crew to a Venture that already exists.

- **Launch Venture** is the final action of **Schedule**; there are no Crew or Budget steps and no **Skip for now**. Signed out, it opens log in or sign up; after **Continue with Google** or the email one-time code, I return with the same draft. Completing sign-in alone never launches or shares anything. Signed out on the homepage, **Log in** sits beside **Plan something**.
- **Launch Venture** creates the Venture and opens its Plan Board, led by **Invite your Crew**. Its panel opens right under the button, with the Venture card below it as the preview, and the first time asks for **Max crew opt-ins** and, for fixed dates, **RSVP by** ([CREW-08](#crew-08)). The budget is optional on the board (**+Set budget**) and never blocks.
- Retrying a launch after a network interruption returns to the same Venture.
- Once the [privacy policy](legal/privacy.md) and [terms](legal/terms.md) are published (D14), log in or sign up says that continuing agrees to them and links both. The links open a new tab, so I keep what I typed. The footer links them on every page that has one.

<a id="launch-06"></a>

### LAUNCH-06 · Invite my Crew from my phone

As a Planner, I want to invite people the way I start a group text so I can use the chats my Crew already has.

- **Invite your Crew** opens my phone's share menu with a short message and the Venture's group link. I pick any app I have, such as Messages, WhatsApp, Discord, Slack or Messenger, choose a group chat or people from my own contacts, and send it myself.
- On a computer, ifcancan's own menu leads with **Copy invite**, which copies the message and link so I can paste them into any app. **More apps** opens my computer's share menu where it has one, and **Email** opens my own email app. ifcancan sends nothing and keeps no record of who I sent it to.
- Chats get only the link, so they show just its preview: the title in the picture, and under it "Pick your dates by [deadline]." (PRD v0.58). **Email** keeps the dates and the deadline, for example "Cabin weekend? Pick the dates that work for you by Fri, Dec 11.", because mail shows no card (PRD v0.51). On the Plan Board I share through **Invite your Crew**. Once the link is set up, other Venture pages keep **Share** in the header. I can share again at any time, and sharing uses no spot. Sharing new dates is the exception: **Let your Crew know** sends a short message saying what changed with the link (PRD v0.57).

## Join and manage the Crew

<a id="crew-01"></a>

### CREW-01 · Join from a group link

As an invitee, I want to respond from the link someone sent me so I can join without installing an app or creating an account.

- The link can be forwarded. Its landing page shows the Planner, the Venture details, and the **Pick your dates by** deadline when one applies.
- While joining is open, I enter my name under **Give [Planner] your name** and submit availability, including **None of these work**, or an RSVP for a fixed date. Submitting without a name asks for one. If an active member already uses my name, I'm offered an initial, and I can keep the name anyway. Instead, I can tap **Log in or sign up** under the answer, which opens the log in or sign up screen with **Continue with Google** and email (PRD v0.71); signing up asks for my name and an optional photo, filled in from Google when I used it, and I can change both. Then I come straight back to this invitation with my name and photo filled in, and my response is linked to my account. An entry I already have in this Venture reopens.
- The invitation uses my date format. It shows the ifcancan wordmark, then the Venture’s slide, **Can you make it?** or **Which dates work?**, one sentence with **[Planner] invited you.**, the dates and the deadline, then the name field with the RSVP actions or calendar, then **Log in or sign up** (PRD v0.71). A title too long for the slide is whole in the sentence. Answering without a name moves me to the name field, with the message tied to it. **Pick your dates by** is in the Venture time zone, so its day matches the chat preview, and names the zone when mine differs.
- My first successful submission creates an active Attendee entry and takes one spot for each person it covers. Opening the page or triggering a message preview uses none.
- Once an answer or RSVP saves, I see **Saved. [Planner] can see your answer.** under the buttons, or **…can see you’re in.** or **…can see you can’t make it.** for an RSVP, scrolled into view on a phone. A failed save shows its error instead, and my next tap on the calendar clears it until that change saves.
- Once I’ve answered, and unless I can’t make it, I see **The plan** under my answer: what’s decided for the Whole Venture and each day, what to bring and the shared note, read only (PRD v0.87). The group link alone never opens it.
- Under the buttons, once the privacy policy and terms are published (D14), the invitation says that answering agrees to them and links both in a new tab.
- As a guest, I can tap **Log in or sign up** to open the plan on any device. I come back to this invitation with my answer linked to my account, and both open on any device.

<a id="crew-02"></a>

### CREW-02 · Return to my own response

As an Attendee, I want to return to the response I submitted so I can update it even if someone else has my name.

- Reopening the group link in the same browser restores my Crew entry and shows **Responding as [name]**. **Copy your private link** restores access on another device. If joining has closed or the Venture is full, logging in from that page brings back an answer I gave with an account.
- Two people with the same display name can join separately. Editing requires the matching private credential and is limited to that member’s own responses and eligible support votes.
- An active membership has one current availability response and one current RSVP. Editing a response keeps the same spot.

<a id="crew-03"></a>

### CREW-03 · Become a Collaborator using my existing entry

As an Attendee, I want to become a Collaborator so I can suggest ideas or organize a side plan and keep the responses I already gave.

- I sign in or create an account with **Continue with Google** or an email one-time code, from the invitation or later. Google and the code reach the same account for the same email address. Linking an entry I made as a guest requires both the verified account and that entry’s private response credential.
- After I answer while logged in, unless I can’t make it, I see **Help plan it** with **Ask to help plan**. One tap sends it and shows **You asked to help plan.** I can send one request per Venture (PRD v0.90). The Planner, answering their own Venture, doesn’t see it.
- The Planner sees **[Name] wants to help plan** on the Plan Board and at the top of **Who**, with **Approve** and **Not now**. **Approve** makes me a Collaborator, shown as **Helps plan**, and I can add ideas the next time I open the Venture. **Not now** leaves **Can add ideas** off on my row, and I’m not told. The Planner can turn **Can add ideas** on or off for anyone who logged in and isn’t **Can’t make it**, whether or not they asked. ifcancan sends no message either way.
- I keep my Crew entry, spot, availability, RSVP, and support votes. The private credential restores response access across devices. Collaborator actions require the linked account and the Planner’s approval.

<a id="crew-04"></a>

### CREW-04 · Know whether I got the last spot

As an invitee responding to a nearly full Venture, I want to know whether I got the last spot so I can make plans accordingly.

- With five active members and six spots, two simultaneous first submissions from the group link produce exactly one new member with one response. The other submission gets the departure screen.
- If I answer for more people than there are spots left, nothing is saved, and I’m told how many are left so I can answer for fewer (PRD v0.103).
- A new visitor to a full Venture sees **This Venture is full.** and “All [limit] spots are filled.”, or “The only spot is filled.” when there is one.
- While joining is otherwise open, I log in or sign up to ask for a spot, and coming back signed in sends the request. Already signed in, I tap **Ask for a spot**. The page says **[Planner] has been notified.** once ifcancan has emailed them, and shows it again when I return. Asking twice is one request and one email, takes no spot and gives no access. With a spot free, I get the invitation instead.
- Once the Planner makes room, **Home** says **There’s room for you in [Title].** with **Answer**, until I answer (PRD v0.68).
- After asking, I can choose **Email me if there’s room**, or take it back. If I chose it, I’m emailed once when the Planner makes room.
- Once the Planner makes room, the same link shows me, logged in, **There’s room for you.** and my answer takes that spot. Anyone else with the link still sees a full Venture.
- Once a date is locked, I can RSVP without asking until **RSVP by**, while there are spots. After **RSVP by**, I see **You missed the RSVP.** and can ask the same way until the Venture starts, even with spots free. If I’m let in, my link opens the RSVP to me alone, and I can answer or change it until the start (PRD v0.89).
- As the Planner, logged in, I see **This is your Venture.** and **Open Plan Board** on my own group link instead of being asked for a name.
- Filling the last spot leaves date selection with the Planner. Existing members can still edit availability while voting is open and return to RSVP after Date Lock-In.

<a id="crew-05"></a>

### CREW-05 · Manage the people who actually joined

As a Planner, I want to see the active Crew and manage capacity so the roster and date results reflect the people taking part.

- **Who** shows joined members and capacity, such as **5 of 6 spots filled**; the Plan Board cover and my Venture cards show the same count, and the planning headcount only once I set it (PRD v0.45). On the cover, the whole count opens **Who**, the spots filled and the headcount alike (PRD v0.94). Someone who answered for others shows as **Linda + 2**, and every count is of people (PRD v0.103). I can compare actual opt-ins with the planning headcount and raise the opt-in limit.
- The [R1 measure](prd.md#pilot-targets) uses active spots filled divided by **Max crew opt-ins**. With a limit of 20, 11 meets the 55% target and 10 falls short. Editing an answer, voting, claiming an item or changing the planning headcount adds no spot.
- When someone asks for a spot, I get one email with a link to the Plan Board, and the Plan Board’s cover and **Who** show **[Name] asked to join.** **Make room** raises **Max crew opt-ins** by one, unless a spot is free, and holds it for that person; tapping twice raises it once. I can’t lower the limit under a held spot, and **Let back in** can’t use it.
- **Home** shows who asked, for each of my Ventures, and the number beside **Home** in the menu counts them, until I answer (PRD v0.68).
- After **Make room**, the screen says whether ifcancan emailed the person or I should let them know.
- **Not now** clears a request without telling the person. **Take back the spot** releases a held spot nobody has used and lowers the limit again if **Make room** raised it. Between **Pick your dates by** and the lock, requests stay on **Who** without **Make room**. Only I can see or answer requests.
- After **RSVP by**, the button reads **Let in**, and I can use it until the Venture starts, for requests from before the lock too. It uses a free spot, or raises **Max crew opt-ins** by one (PRD v0.89).
- Once an idea’s place is **Someone’s home**, each person who isn’t out has **Can see home addresses**, off until I turn it on. It covers every home in this Venture, and I can turn it off again. Someone I remove, or who can’t make it, no longer gets the address (PRD v0.86, [BOARD-06](#board-06)).
- **Remove from Crew** revokes that member’s private response access and excludes their responses from active counts and availability overlap.
- Raising the limit or removing a member makes room for a new opt-in while joining is open. A removed person who still has the shared link can submit a fresh opt-in during that window, and after it can only ask.

<a id="crew-06"></a>

### CREW-06 · Say which days I can join

As an invitee, I want to tell the Planner which days I can come so they can include me when I can join for only part of a Venture.

- The proposed dates appear as calendars, one month grid for each month with proposed days, showing only the weeks that contain them. Proposed days sit on one tinted band and the days I can make are solid on it. Days in those weeks that aren't proposed are quieter, named "Not proposed" for screen readers, and can't be selected. A legend shows **Proposed** and **You can make it** (PRD v0.53).
- I can select a range by tapping its first and last day (a single day is two taps on it), tap a selected day to clear only that day, tap outside my selections to add more ranges or days, or tap **Available every day** and then tap the days I can't make (PRD v0.44). A day I can't make looks empty, not crossed out.
- However I answer, it saves as the proposed days I can make, in the Venture time zone. One answer covers every proposed range, with one Crew entry. **None of these work** clears my selections.
- **Bringing anyone?** is a closed link. If I open it, I can say how many of us I’m answering for, up to the spots left and at most 20, without names or ages. Each of us takes a spot, and the days are ones all of us can make. Coming back, I see the number I saved and can change it by answering again. **None of these work** holds one spot (PRD v0.103). When no spot is left, it says who can add more, or, on the Planner’s own invitation, links to **Who** to **Add spots**.
- While voting is open, I can use my private response access to change the days I offered. The Planner sees my latest answer.

<a id="crew-07"></a>

### CREW-07 · Open the Venture from its card

As an invitee, I want the link in my group chat to show what the Venture is so I can open it with one tap.

- The Venture card is a 35 mm slide (PRD v0.71) with the title, the proposed or locked dates and **FROM [the Planner’s first name]** (PRD v0.80). On the Plan Board it also carries the deadline: **Pick your dates by [the deadline]** before lock, **RSVP by [RSVP by]** for a fixed or locked date, and a small lock beside locked dates. It never shows Crew names, private links, addresses, the Venture brief, maps or paid links.
- The card is drawn in the Planner's date format when they share. The invitation page shows dates in my own format.
- The card's picture is five layered waves along the bottom, lit by the title and dates, with no sun. No shape touches any text, even with the longest title and dates, and the locked dates are only slightly larger than the proposed date chips.
- A long title shrinks, but stays on one line and ends in “…” when it doesn’t fit (PRD v0.73). The card shows at most two proposed date ranges, the first two in the order the Planner proposed them, and any more appear as one **+N more** chip; if two ranges don’t fit on one row, it shows one range and **+N more**. Card dates use the short form.
- In a chat, the preview's picture is the Venture's slide with the title, the dates and who it’s from, without weekdays (PRD v0.73). The line under it, in the chat's own type, reads "Pick your dates by [the deadline]." or, for a fixed or locked date, "[dates]. RSVP by [RSVP by].", in at most two lines that never break inside a date, and the description carries the proposed dates (PRD v0.58). The picture keeps the navy ground in Storm, and the page's theme color is the waves' darkest aqua, for the bar a chat draws under the preview.
- The card is large and nearly square, like a 35 mm slide, with a 3:2 window, and the chat's picture is the same slide, whole, with the app's ground on both sides (PRD v0.91).
- The card's window can hold one photo. The Planner taps the window, on **Set the Scene** or the Plan Board, and adds, moves, changes or removes the photo in a modal that closes on the finished card (PRD v0.92 and v0.104). Without one it shows the waves. The Planner is told first that anyone with the link can see it, and to leave out children and home addresses. The photo reaches ifcancan without its location, shows on the invitation, in the chat's preview and in lists, and its file is deleted when it's replaced or removed, or when the Venture or account is deleted. If an upload fails, the card keeps what it had and says so.
- Tapping the card opens the Venture in my browser. A preview or an open takes no spot, and a message shown without a card still has a readable link.

<a id="crew-08"></a>

### CREW-08 · Close RSVPs by a deadline

As a Planner, I want a deadline for RSVPs so I know who's coming in time to plan.

- **Lock this date**, or the first **Invite your Crew** on a fixed-date Venture, asks me for **RSVP by**. It defaults to seven days later and can't be later than three days before the Venture starts; when the start is sooner than that allows, the deadline is the start, or the end of the first day when there's no start time (PRD v0.64). If the deadline has passed, **Invite your Crew** says why **Share** is off.
- After that, **Change the RSVP date** on the Plan Board moves the deadline earlier or later under the same rules, without changing the Venture's date or anyone's answer. If it had passed, RSVPs open again; three days or less before the start, they stay open until the start. The panel says how many people didn't respond in time and still need **Let back in**. A failed save changes nothing. Once saved, **Let your Crew know** offers a short message with the new day (PRD v0.106).
- The locked card and the invitation show the deadline. Until it passes, members can answer or change **Count me in** or **Can’t make it**.
- When it passes, a member who hasn't RSVPed sees **You missed the RSVP.**, or **This Venture has departed.** once it has started (PRD v0.89), with **Request to follow**, appears to me as **Didn't respond**, and their spot opens. **Let back in** restores their entry and earlier answers so they can RSVP, until the Venture starts.
- Someone who missed it can ask to come back until the Venture starts, by logging in or signing up. They see **[Planner] has been notified.** and can choose to be emailed. I get one email, and see **[Name] missed RSVP by and asked to come back.** on the Plan Board’s cover and **Who**, with **Let back in**, which raises **Max crew opt-ins** by as many as it takes to fit everyone their answer covered, and **Not now** (PRD v0.68).
- A guest who asks needs the private link their browser holds, and their entry is then linked to their account. Nobody else can claim it.
- Without a request, **Let back in** is refused when **Max crew opt-ins** has no room for everyone their answer covered. It is always refused once the Venture has started. After **Change the date**, someone who lapsed stays lapsed until I let them back in.

<a id="crew-09"></a>

### CREW-09 · Recognize each person’s reply

As a Planner, I want each person's name beside their answer so I can see at a glance who is available and who is coming.

- My **Who** view shows the name each person entered beside their latest answer. For example, **Linda · Saturday works** becomes **Linda · Going** when Linda confirms the locked date, with the days Linda offered on the line below. Between the lock and Linda’s RSVP it reads **Linda · No answer yet**. Members who logged in are listed first, with their account photo when they have one, then everyone else.
- ifcancan keeps no phone numbers, email addresses or contact photos from my phone for the Crew; a member who logged in shows their own account name and photo. It can't list people who received the message but haven't answered.
- Availability and attendance have separate statuses and counts.

<a id="crew-11"></a>

### CREW-11 · Get reminders in my own calendar

As an invitee, I want the Venture's deadlines and dates in my own calendar so my phone reminds me without ifcancan messaging me.

- As soon as I open the invitation, before I answer, I see **Get a reminder before [the deadline]** below the main action. It offers **Subscribe** first and **Add to calendar**; on Android, only **Add to calendar**. Once I've picked my dates and until they're set, it offers only **Subscribe**. After **Count me in**, **Add to calendar** is a full button in the box, under **Saved**, with **Subscribe** below it except on Android (PRD v0.110). Tapping it creates no entry, takes no spot and records nothing about me.
- My calendar gets the **Pick your dates by** deadline with an alarm the day before, at 10 AM in the Venture time zone. With **Subscribe**, the locked dates (alarms one day and two hours before; two hours only when times are set) and **RSVP by** (one day before) appear after the lock, and later changes follow, when my calendar app next refreshes. With **Add to calendar**, I can add the dates and **RSVP by** again from the locked card's page or the Plan Board.
- Events show only what the Venture card shows, in the Venture time zone, with the group link: no location, Crew names, private links or contact details. ifcancan sends me no email, text or push.

<a id="crew-12"></a>

### CREW-12 · Nudge my Crew before a deadline

As a Planner, I want a reminder and a ready-made message so I can nudge my group chat before a deadline without writing it myself.

- My own calendar feed adds **Check in with your Crew** two days before **Pick your dates by** and before **RSVP by**, opening the Venture. The Crew's feed doesn't hold these events.
- In those two days the Venture shows a card, such as "5 have answered. The last day to pick dates is Friday.", with **Send a reminder**. It offers two or three fixed messages with the deadline and the group link, and opens the same share menu as **Invite your Crew**. I pick the group chat and send it myself; ifcancan fills in no recipients and keeps no phone numbers.
- Before the lock it is one reminder to the whole group. Before **RSVP by**, the card names members who opted in but haven't RSVPed, such as "Sam and Priya haven't confirmed."
- When I change a locked date (D7), **Let your Crew know** offers the message already written. I can dismiss any of these cards. **Not now** puts a nudge away on this device until the deadline changes.

<a id="crew-13"></a>

### CREW-13 · Cancel a Venture

As a Planner, I want to cancel a Venture that isn’t happening so my Crew knows and nobody keeps answering or planning for it.

- Only I can cancel, from the Venture’s settings, any time after launch. **Cancel this Venture?** says the Crew will see it was cancelled and that it can’t be undone, lists any options marked **Booked** so I can cancel them with the provider, and offers **Cancel Venture** and **Keep it**. A double tap cancels once; a failed save changes nothing. If there are side plans, the panel names each with its Planner, how many are going and how many options are booked, and cancelling cancels them in the same save.
- Once it is saved, **Let your Crew know** offers two fixed messages and opens the same share menu as **Invite your Crew**. Closing the menu keeps the card until I share or dismiss it.
- Anyone opening the group link or a private response link sees **[Title] was cancelled.** with the dates it had and my first name, and no plan, brief or Crew. If I later delete my account, only a bare notice stays ([CREW-14](#crew-14)). The server refuses answers, RSVPs, support, ideas and requests. Viewers see **Cancelled** under **Following**. The Venture card shows **Cancelled** in place of the dates.
- A side plan’s Planner and members see **[Side plan] was cancelled because [Venture] was.** Its Planner also gets its own **Booked** list and its own **Let your Crew know** card for their subgroup.
- The calendar feed keeps each event as “Cancelled: [Title]”, marked cancelled and without alarms, until the original end date, then holds nothing; my **Check in with your Crew** events go. The Venture stays in my list as **Cancelled**, read-only, and never appears as a **Past Crew** source.

<a id="crew-14"></a>

### CREW-14 · Delete my account

As anyone with an account, I want to delete it myself so ifcancan no longer holds information about me.

The rules are in the [PRD](prd.md#deleting-an-account), and the checks behind each line in [Account deletion](account-deletion.md).

- **Delete account** is in **Settings**. It says what goes, with how many Ventures and Crews, and that it can't be undone, with **Delete account** and **Keep my account**. Answers this browser gave without logging in are listed too, not ticked, and I can choose to delete them.
- If I plan a launched Venture that isn't over or cancelled, I see each one and can cancel them one at a time or all together ([CREW-13](#crew-13)). Everything marked **Booked** is listed first. **Let your Crew know** is offered, and I can skip it. The server refuses the deletion while one is still active.
- I confirm with a new code sent to my email, whether I log in with email or Google. An old, wrong or used code deletes nothing.
- Until the server accepts, any failure changes nothing. Once it accepts, every device I'm signed in on is refused at its next request. A double tap makes one request, and an interrupted cleanup finishes by itself. I'm told it's finished only when it is.
- My email, name, sign-in and photos are deleted, with every Venture I planned. If I sign up again with the same email, nothing comes back.
- The link to a Venture I cancelled shows **This Venture was cancelled.** and nothing else, until its original last day ends, or for 30 days if no date was set. Its card picture and photo are no longer served.
- In every other Venture, my entry, answers, requests, private links and ideas not in the plan are deleted, and my spot and claims are freed. An idea already in the plan stays, without my name.
- Usage records keep no ID of mine. The [privacy policy](legal/privacy.md) says what stays for a while in backups and at providers.

<a id="crew-15"></a>

### CREW-15 · Delete my answer without an account

As a guest, I want to delete the answer I gave so my name isn't kept for a Venture I've left.

- From my private link, or the browser I answered in, **Delete my answer** asks once, then deletes my name, availability, RSVP and private links and frees my spot. A failed delete changes nothing.
- It works after a lock, after **Cancel Venture** and after the Venture is over. While joining is open, I can answer again as someone new.
- It deletes only the entry my link opens, even if someone else has my name. The group link alone deletes nothing.
- If I lost my private link, the page tells me to write to the privacy address. Nothing is deleted on my name alone.

## Choose a date and confirm attendance

<a id="date-01"></a>

### DATE-01 · See where availability overlaps

As a Planner, I want to see who responded and which days work for them so I can choose a time that fits the crew.

- Live response pills and a countdown show who answered and how much time remains. The calendars show two layers: how many people can make each day, and, when I set a length, the best stretches highlighted. Each stretch is a row that opens, and tapping it chooses it on the calendar. The Plan Board names the leading date, such as **Tue, Dec 29 works for all 3**, and opens **Review dates** (PRD v0.63).
- Only successful opt-ins appear on the response roster. **None of these work** counts as a submitted response with no days selected. A pending response is distinguishable from that answer.
- A stretch of my length can start on any proposed day but never crosses a day that isn't proposed. Stretches are ranked by how many people can make every day of them, then by how many can make part, then earliest first. Each person counts once per stretch, and an answer for three counts three.
- With a length of 2 nights, four people who picked June 11–13 and one who picked only Saturday show **4 for all 3 days · 1 for Saturday only**. Saturday has five people available. When partial respondents picked different days, the summary reads **N for part**, and tapping the stretch shows who can make which days.
- While voting is open, edits replace earlier answers. If the Saturday-only respondent adds Friday and Sunday, I see **5 for all 3 days**.

<a id="date-02"></a>

### DATE-02 · Resolve an inconclusive vote

As a Planner, I want to review the results or give the crew another chance to respond so a tie or a missed deadline still leaves me a way forward.

- At cutoff, the server closes availability submissions and the workspace retains the results. A stale voting tab cannot record a late answer.
- Someone who never responded and opens the Venture after the cutoff, before a date is locked, sees **The date isn’t set yet.** and that they can RSVP from the same link once it is (PRD v0.89), unless the Venture filled first.
- With zero replies, partial replies, or a tie, date selection remains pending until I lock a time. Before locking, I can move the cutoff forward to reopen voting and permit new joins where capacity allows.
- If everyone answers without a clear match, I can lock a partial match or revise the proposed dates and reopen voting. When I add days, everyone who already answered is asked about those and their earlier answer is kept. **Who** says who **Hasn’t answered your new dates**. Taking days away asks nobody.

<a id="date-03"></a>

### DATE-03 · Lock the time I choose

As a Planner, I want one explicit action to lock the dates so everyone can move on to planning around the same date.

- I lock from the counts per day, the only calendar on **Review dates**. The best date is already chosen, tapping another proposed day chooses that one, and the button names what it locks, such as **Lock Tue, Dec 29** (PRD v0.63).
- **Lock this date** saves the chosen stretch or day with its **RSVP by** date ([CREW-08](#crew-08)) and moves the Venture to **planning** together. The existing board maps its outline onto the locked dates.
- Only after the lock is saved do I see the locked card and one main button, **Share the date**, in the row above it. The card says the date is set, so no other message repeats it. It opens the share menu with the group link, whose preview shows the title and, under it, "[dates]. RSVP by [RSVP by]." (PRD v0.58); **Email** also carries the dates, such as "The dates are set for Cabin weekend: Fri, Jan 22 – Sun, Jan 24. RSVP by Sat, Dec 19." (PRD v0.61). I type nothing, so the dates can't disagree. It uses the original group URL, so I can send it to the same chat.
- A double tap locks once, and a failed save changes nothing and asks me to try again. Until I've shared once, **Who** shows **Not shared yet** with **Share the date**; closing the share menu keeps that reminder, and the date stays locked. After a share it reads **Shared**, with **Share again**.
- Members who answered reach their own entry from it, including from the first invitation in the chat, and a new visitor can RSVP. The locked card uses a new image address, so a chat doesn't reuse the old card's picture.
- An early lock immediately closes availability, but not joining. Submitting from a stale tab shows the current phase. Reopening the invite also loads the current state.
- If I already answered and change my days on a page left open, I see the locked date and am asked to RSVP; the new days aren’t saved.
- After a lock, anyone with the link, whether or not they gave dates, sees “The date is already locked in for [date].” and answers **Count me in** or **Can’t make it** until **RSVP by**, up to **Max crew opt-ins**, which I can still change. After **RSVP by** they can ask to join until the Venture starts ([CREW-04](#crew-04)); after that they see **This Venture has departed.** and **Joining closed when it started.** (PRD v0.89)
- I can add start and end times as I lock. A Venture that starts today needs a start time still to come. A locked date can’t be unlocked, only changed (PRD v0.61).
- Until the Venture starts, I can **Change the date** (D7) of a fixed or locked date in the same panel, from the Plan Board's cover or **Edit Venture**, with a new **RSVP by** filled in under the same rules. The panel shows **Was [old dates]**, rings them on the calendar, and tells me how many people have answered and that everyone will be asked to RSVP again. A new time counts as a new date. Saving keeps memberships and availability and resets every RSVP to pending, on every save path. Only after it’s saved, **Let your Crew know** leads the cover: **Share** sends the new card with "[Title] has a new date: [dates]. Count you in? Respond by [RSVP by]." and the link, and **Not now** leaves **New date · Not shared yet** on the Plan Board and **Who** until I share (PRD v0.57). A Venture nobody has been sent skips that step. A double tap changes it once, a failed save changes nothing, a started Venture can't change its date, and a cancelled Venture doesn’t offer it. Side plans follow [CHILD-03](#child-03).

<a id="date-04"></a>

### DATE-04 · RSVP to the actual date

As an opted-in Attendee or Collaborator, I want to see the time the Planner chose and confirm whether I can come so the crew has an accurate attendance count.

- I can open the original link or the locked card. With my private response access restored, I see the locked schedule and the usual **Count me in** or **Can’t make it** actions. My RSVP updates my existing Crew entry.
- My RSVP covers the whole locked Venture; I can’t choose part of it (D6). It can cover several of us, as **Count us in** (PRD v0.103, [CREW-06](#crew-06)); **Can’t make it** holds one spot. The Planner still sees the days I offered while voting.
- The Planner sees confirmed, declined, and pending attendance. My RSVP stays pending after I offer days, for all of the locked dates or part of them, until I answer for the locked date. Availability and attendance totals remain distinct.
- I can change my answer until **RSVP by**. If it passes without an answer, I see the departure screen unless the Planner lets me back in ([CREW-08](#crew-08)).
- Once I’m in, the same link also shows me the plan: a simple, read-only view, without the Planner’s private contact data (D6; before the R1 pilot, Dot, December 26, 2026). Suggesting and voting come with M5.

## Follow a Venture

<a id="view-01"></a>

### VIEW-01 · Request access after joining closes

As a visitor who missed the join window, I want to ask to follow the Venture so I can still see the plans the Planner chooses to share.

- When capacity is full, or joining has closed at the cutoff or **RSVP by**, I see the departure screen and **Request to follow**, even if I previously opened an invitation. Its message depends on how joining closed ([CREW-04](#crew-04), [DATE-02](#date-02), [DATE-03](#date-03)).
- From a group link, I can request directly if signed in. If signed out, I enter my email and tap **Request to follow** in the private email to sign in or create my account and submit the original request. A follow link the Planner shares with **Invite to follow** takes me to that same action.
- An email preview leaves the private link usable. An intentional tap shows **Request sent** and repeating it creates at most one pending request. Following takes no Crew spot or RSVP and requires the Planner’s approval for access.

<a id="view-02"></a>

### VIEW-02 · Decide who may follow

As a Planner, I want to review and revoke Viewer access so I control who can read the shared plan.

- I can approve or decline a pending request. Approval grants access to that signed-in account. A declined request grants no access.
- Revoking approval removes the Venture from that account’s **Following** list and denies future reads, including through a previously saved direct link.

<a id="view-03"></a>

### VIEW-03 · Read the shared plan across devices

As an approved Viewer, I want to find the Venture when I sign in on another device so I can follow along without asking for another invitation.

- **My Ventures → Following** lists the approved Venture on any device signed in to my account.
- I can read the shared plan. Home addresses, their coordinates and minors’ details are redacted before the data reaches my device, and I see no map for a redacted address. The Crew’s Venture brief, gear list, claims and packing progress are excluded. Viewer access is read-only and gives no permission to vote, generate ideas, or post suggestions.

## Build the shared itinerary

<a id="board-01"></a>

### BOARD-01 · Build a plan and choose when to ask the Crew

As a Planner, I want to plan Saturday dinner directly or ask Collaborators for options so I can involve the Crew when I need ideas.

- The board accepts unscheduled ideas and relative days before date lock. It builds calendar days from the locked dates in the Venture time zone. A one-day Venture opens its day by default. Collapsed days show open and decided counts.
- I can add a decision to a day or to **Whole Venture**, the PRD’s label for decisions spanning days. A title is enough. A time window, spending limit, and note are optional.
- An open question shows **+ Add an idea** to everyone in the Crew except Viewers. For me and signed-in Collaborators it opens the **Add Idea** form; anyone else sees the Collaborators-only screen (FLOW-03).
- From **+ Add to the Venture**, **Activity**, **Food**, **Flights**, **Transport**, **Other** and overnight **Stay** open [editable prompts](plan-board.md#decide-what-to-add). Opening or closing a prompt adds nothing. On an empty board I see **Something to do**, **Something to eat** and, for an overnight Venture, **A place to stay**. I can also open **What to bring**.
- **Food** takes a direct answer. **Potluck**, **Cook together**, **Order in** and **Eat out** keep my typed answer when I switch. **Add another dish** preserves the first dish.
- **Lock it in** is the main button. **Save as a question** keeps it open for later, starting with my answer if I typed one, and tells me only I see it. Once questions are shared, all active Crew can vote. An invitation is never sent by either action.
- I can lock a must-do directly or start it as a question with no options.

<a id="board-02"></a>

### BOARD-02 · Bring an idea to a decision

As a Collaborator, I want to suggest a place by name or with a link I already have so the crew can compare it with other ideas.

- Before the Crew can open the Plan Board, someone who helps plan adds ideas from the plan on the invitation: a name, an optional time and an optional link, on a day or the **Whole Venture**, with no place (PRD v0.90). Everyone who’s in sees each idea and whose it is, and its author can **Remove** it.
- The Planner sees **[Name]’s idea** in its day, with **Add to the plan** and **Set aside**. Nobody else can put it in the plan (PRD v0.90).
- The Planner and signed-in Collaborators use one editable **Add Idea** form for manual entry, a provider link, or supported provider JSON. Recognized fields populate the form. An unfamiliar link can still be saved as the source.
- Only the title is required. An option can carry a note, place, source URL, proposed time, and estimated cost with currency and basis.
- Each option records its origin without asking anyone: `search` (added through **Found something? Add it here** after an ifcancan-built search), `pasted`, `manual` or `ai`. Origin never changes the carousel order, support counts or the locked choice.
- Each decision has one horizontally scrolling carousel of options. A proposed time and quoted price belong to the option they describe.

<a id="board-03"></a>

### BOARD-03 · Search with the plan’s existing constraints

As a Collaborator looking for dinner, I want to use the date and spending limit already on the decision so I can find places that fit without asking the crew again.

- The decision carries forward applicable dates and limits from Date Lock-In and Budget. A whole-Venture target provides context until a decision-specific spending limit is set.
- A **Food → Eat out** decision shows **Find a table** to the Planner and signed-in Collaborators. ifcancan builds the link: an OpenTable search for the broad area with, where OpenTable supports them, the locked date, the decision's time window and the planning headcount as party size. Before date lock it searches by area alone. It carries no names, contact details, Venture title, brief or invite links, and manual entry stays available beside it, never below it.
- Opening **Find a table** records one D15 **search opened** event with only the decision ID, the decision kind, the provider, my member or account ID and the time.
- When I return to the board, the dinner card offers **Found something? Add it here** with **Add Idea** open. An idea added there is saved with origin `search`.
- Dinner starts with provider links such as OpenTable. Where the provider supports date or budget constraints they are passed through. Otherwise, available comparison data can be used to rank or flag results.

<a id="board-04"></a>

### BOARD-04 · Support any options I would enjoy

As an Attendee, I want to give or withdraw a 👍 on several options so I can tell the Planner what I like while keeping my attendance answer separate.

- Planners, Collaborators, and Attendees can toggle their own support on any number of options open for voting. An Attendee can do this through private response access without an account.
- Turning a toggle off withdraws that person’s support. An unchecked option carries no signal. Support counts update independently of RSVP.

<a id="board-05"></a>

### BOARD-05 · Put one choice on the itinerary

As a Planner, I want to lock an option right where the crew discussed it so the decision becomes part of the day’s plan in one action.

- With **Your answer** filled in, **Lock it in** adds the item immediately. I can finish the itinerary without creating any poll. The chosen item appears once on the board, in costs when priced, and on **Print one-sheet** in the Venture menu.
- On a question, **Lock this option** is available even with zero votes. The chosen option moves first in its existing carousel, gains **Locked in**, and puts the same decision card and its details on the itinerary immediately.
- Other options remain in the carousel. Support can still change on every option open for voting, including the locked choice. Changing support leaves the selection and its position intact.
- If I explicitly lock a different option, it moves first and the itinerary updates to that choice.

<a id="board-06"></a>

### BOARD-06 · Keep time, place, and booking details with the choice

As a Planner, I want the itinerary card to carry the details of the option I chose so the crew can find it and I can track any reservation.

- The card shows the exact time if known, otherwise the existing window, then **Time TBD** if neither exists. I can add or edit the exact time on the card.
- As soon as I choose what to add, **When?** offers **Morning**, **Afternoon**, **Evening** or an exact time, and I can change it later. A day stays one list, in time order, until I choose a part of the day for something; then it divides into those parts (PRD v0.90).
- The location appears as text with **Open in Maps**. With coordinates, **Show map** opens a map with the pin. Nothing map-related loads until someone taps **Show map** or **Drop a pin**.
- When the provider gave no coordinates, **Drop a pin** opens the map so I can place the pin or confirm where it sits. ifcancan calls a geocoder only if neither the provider nor I set a location, and the option records whether its coordinates came from the provider, my pin or the geocoder.
- Once I fill in **Where**, I can mark it **Public place** or **Someone’s home** (PRD v0.86). My Crew sees a public place. Only people I’ve approved on **Who** see a home’s address; the rest see **At someone’s home**, with no address, area, coordinates, link or notes. A place I haven’t marked isn’t shown to anyone. The server applies this before the plan reaches their device.
- A Viewer sees no map or coordinates for a redacted home address.
- I can mark the option **Booked** on the card. I handle reservations and cancellations with the provider. Switching away from a booked option gives me one reminder to check that reservation. The booking status stays with its original option.

<a id="board-07"></a>

### BOARD-07 · Open the booking page from the plan

As a Planner, I want to open a locked option’s provider page from the plan so I can book it.

- The locked option’s source link opens the provider’s page.
- Opening it records one click-out event for pilot measurement (D15) with only the option ID, the decision kind, my member or account ID, and the time. Nothing else changes: RSVP, support and **Booked** stay as they were.
- Collaborators and Attendees can open it too.
- The pilot report for D17 reads this click-out with the funnel from BOARD-03: searches opened, ideas with origin `search`, those locked, and those marked **Booked**.

<a id="board-08"></a>

### BOARD-08 · Tell the crew what this Venture is about

As a Planner, I want a short brief at the top of the Plan Board so everyone suggesting ideas knows the feel and what to avoid.

- The brief has three optional fields: **What should it feel like?**, **Anything to avoid?** and **Notes for the crew**. The form tells me the crew will see what I write.
- Only I can edit it. Collaborators and Attendees see it at the top of the Plan Board. Viewers never receive it, and it never appears on invite cards, group cards, link previews, emails or texts.
- When the brief is empty, I see **Add a note** (PRD v0.50) and the crew sees nothing.
- Print shows only the feel line of a shared brief. A private draft stays off print.
- When I import a browser Venture, its brief and earlier planning answers stay private to me until I tap **Share with crew**.

<a id="board-09"></a>

### BOARD-09 · Know what to bring

As a Crew member, I want to see what the group needs and claim my share so we arrive with enough supplies.

- The Planner opens one **What to bring** list from any day, **Whole Venture** or **Food → Potluck**. An item has a name and a positive whole quantity. Only the Planner can add, edit or remove requests.
- **Shared gear** shows each contributor, the amount claimed and the quantity still needed or **Covered**. Active Crew, including the Planner, Collaborators and account-free Attendees, can claim and release their own units. Releasing a unit makes it available immediately. Leaving or removal frees my claims.
- Two people can split a request. Two competing claims for the last unit cannot both succeed. Reject stale revisions and show the latest item. A claimed item cannot be renamed or reduced below its claimed quantity. Confirm removal and explain that this clears claims.
- **Bring your own** sets a quantity for each person. **My list** includes these items and my shares. Packed checks stay on my device. Viewer responses, invitations, previews, calendar feeds and analytics omit the list and claims.
- Print shows quantities without contributor names or checkmarks. A duplicate keeps the requests with no commitments. Claiming, releasing and packing leave the itinerary, support, RSVP, budget and booking state unchanged.

## Track the shared budget

<a id="budget-01"></a>

### BUDGET-01 · Keep the target I entered

As a Planner, I want the budget to remember the amount and basis I chose so the crew can still tell what I meant when the headcount changes.

- A new or edited target preserves its amount, currency, and basis. The Plan Board shows, for example, **$150 per person** or **$600 total**. An older Venture with only a saved total displays that total and can be edited to use a per-person basis.
- A Venture launches without a target and shows **+Set budget** until I set one. Every state opens the Budget view, where I can set or edit the target. The Venture can select and confirm costs while the target is unset.

<a id="budget-02"></a>

### BUDGET-02 · See the cost of switching options

As a Planner, I want to see how much a different choice adds or saves before I lock it so I can weigh the difference against our target.

- Option cards show price and basis when known. An included option’s estimated cost enters the running total when selected. Unselected suggestions stay outside the total.
- Replacing a $360 cabin with a $480 cabin previews **Adds $120 to the plan**. After selection the budget counts the $480 cabin once and removes the $360 cost.

<a id="budget-03"></a>

### BUDGET-03 · Price the right number of people

As a Planner, I want estimates to follow my planning headcount and bookings to retain their actual quantities so I can see who is covered.

- The Budget view uses the same planning headcount as **Edit Venture** and **Who**. Changing it recalculates the group target for a per-person budget and estimates that use the default quantity. Fixed totals and the saved per-person target retain their values.
- I can override a line quantity, such as four tickets for a crew of six. A headcount change preserves an overridden quantity and a confirmed booking’s recorded price and booked quantity.
- If I expected six people to participate and have four booked tickets, I see **4 tickets confirmed** and the two-ticket gap.

<a id="budget-04"></a>

### BUDGET-04 · Distinguish a confirmed price, a free item, and an unknown cost

As a Planner, I want each selected cost to show what we actually know so I can see the running total and what still needs a price.

- Confirming an agreed or booked amount replaces that item’s estimate exactly once.
- A selected item with an unknown price shows **Cost TBD**. An item explicitly marked **Free** contributes $0.
- If known costs already exceed the target, the view shows the amount over target even while other costs are pending.

<a id="budget-05"></a>

### BUDGET-05 · Understand what the total and average cover

As a crew member, I want to see which costs we agreed to include so I can interpret the per-person average even when we pay separately.

- Selected costs the crew includes count regardless of who pays. Other tracked costs, such as individually arranged transit, appear separately and stay outside the rollup and average.
- The rollup shows its scope and the planning headcount used. The **average per person** divides the included amount by that count. Individual costs can differ.
- Child costs are tracked in the child Venture. The main Planner can include an agreed child cost through a linked entry that follows updates and counts once in the main budget.

<a id="budget-06"></a>

### BUDGET-06 · See when all selected costs are confirmed

As a Planner, I want the budget to show when every included cost is confirmed so I can share a settled total without doing a separate finalization step.

- While costs are outstanding, the crew sees the running cost, confirmed portion, and outstanding **Cost TBD** items.
- When every included selected cost is confirmed, the view automatically shows **All selected costs confirmed** and the confirmed total.

**Acceptance example for the cabin weekend.** The header reads **$150 per person** throughout.

| Planning headcount | Included choices | Group target | What the crew sees |
|---|---|---|---|
| 4 | $360 cabin, $25 activity per person, dinner TBD | $600 | $460 known, dinner still TBD |
| 6 | Same choices with the default activity quantity | $900 | $510 known, dinner still TBD |
| 6 | Cabin confirmed at $390, activity at $150, dinner at $180 | $900 | $720 confirmed, $120 average per person |

## Organize a child Venture

A regular Plan Board card is enough when an activity needs a headcount or a point person. A child Venture gives a subgroup its own Planner, invitations, and RSVPs.

<a id="child-01"></a>

### CHILD-01 · Start a side plan for part of the crew

As a Collaborator, I want to organize a side plan from the main Plan Board so I can take responsibility for an activity that only some of us want to do.

- As a signed-in Collaborator linked to an active main Crew entry, I can start a child Venture with a title. I become its Planner and own its schedule, choices, invitations, and RSVPs.
- The child uses the main Venture’s dates, time zone, and broad location as context. I can enter a settled plan directly or use the date and option decision flows. Use the parent's proposed dates while its date is open. Review child placement against the locked parent dates before displaying it on the itinerary.
- A child links to one main Venture. Nesting ends at that level.

<a id="child-02"></a>

### CHILD-02 · Invite a subgroup and count its RSVPs

As a child Planner, I want to invite just the main Crew members interested in my activity so I can coordinate with the people who intend to come.

- I choose invitees only from the main Crew. I can launch to that subgroup before the main Planner approves itinerary placement. They open the side plan from the main Plan Board, where they're already recognized. ifcancan sends them nothing.
- RSVPs belong to their respective Ventures. If six people confirm for a cabin weekend and four join kayaking, the main Venture still shows six and kayaking shows four.
- If someone leaves or is removed from the main Crew, their side-plan membership ends too.

<a id="child-03"></a>

### CHILD-03 · Add an approved side plan to the main itinerary

As the main Planner, I want to approve a linked summary of a side plan so everyone can see where it fits and its organizer can keep it current.

- The child Planner can request inclusion. On approval, the shared itinerary shows an optional plan summary linking to the child Venture. Child participants and the main Planner have access to child details according to their permissions.
- Changes to the child’s time, meeting point, or cancellation flow through to the shared entry. Moving kayaking from 10 a.m. to 11 a.m. updates the main itinerary.
- If the main dates change, the child Planner is prompted to review the schedule. The child entry is withheld from the updated itinerary until its dates fit.

## Find dinner ideas with Gemini

These stories describe the optional Gemini pilot for an open venue decision.

<a id="pilot-01"></a>

### PILOT-01 · Control who can use my Gemini connection

As a Planner, I want to control whether Collaborators can use my Gemini connection and see the requests against it so I can manage my project’s quota.

- Only the Planner enters a Gemini Developer API key. Credentials stay server-side. Requests use the connected API project’s quota and billing.
- Collaborator generation is off by default. The Planner can enable or revoke it per Venture, set a request limit, and see usage.

<a id="pilot-02"></a>

### PILOT-02 · Generate private dinner ideas inside the Plan Board

As a Collaborator whom the Planner has enabled, I want dinner ideas that fit the plan so I can review them before suggesting anything to the crew.

- On an open venue decision, **Find dinner ideas** works for the connected Planner or an enabled, signed-in Collaborator, including one whose RSVP is pending.
- ifcancan sends the locked date and time, broad area, known budget, and preferences the requester adds. The preferences field starts with the [Venture brief](#board-08)’s feel and avoid lines, and the requester can edit or clear it before sending. Automatically included context excludes Crew names, contact details, private addresses and their coordinates, minors’ details, and invite links.
- ifcancan validates the provider’s JSON against the expected schema before showing private draft cards to the requester. Each card gives the name, location, reason it fits, and details to check.

<a id="pilot-03"></a>

### PILOT-03 · Choose which ideas reach the crew

As the person who requested ideas, I want to edit and share only the ones I would suggest myself so the crew sees choices worth discussing.

- A draft stays private until I choose **Suggest to crew**. A shared idea uses the same support and lock-to-itinerary flow as a manual suggestion. Generating or sharing leaves RSVP status intact.
- An unavailable provider, exhausted quota, or invalid response produces an actionable message and creates no board cards. Manual entry remains available, including for Ventures with no provider connection.

## Planning together

Required for MVP v1.0. FLOW-02 closes in M5, FLOW-01 in M6, and FLOW-03 and CREW-10 in M8.

<a id="flow-01"></a>

### FLOW-01 · Compare whole plans on one board

As a Planner, I want to explore different versions of the same Venture while the Crew considers dates.

- Start with one working plan. Add an idea or link before inviting anyone; until launch the Venture is a draft only its Planner sees. Suggest another plan creates an alternative in the same Venture with its own outline, duration, estimates and support. A title is enough to start.
- Compare a potluck and a picnic, or two multi-day outlines. Show relevant known details, estimated costs as estimates, and the names behind support counts to eligible Crew. A guest can support several alternatives with private access.
- Choose this plan selects one outline and retains the others under Other plans. Selecting a plan and locking dates work in either order. Selecting a plan preserves availability, memberships and RSVP. Only the selected plan feeds the active itinerary and budget.
- Undated ideas and relative days survive date lock. Map Day 1 to the start in Venture time; flag days outside the selected window for review. Retain their ideas. If a proposed date or duration changes, mark earlier support for reconfirmation.

<a id="flow-02"></a>

### FLOW-02 · Show each person the next useful action

As a Crew member, I want to know what the group is deciding and when I have finished my part.

- Show duration first, followed by a fixed date or the proposed dates. With multiple durations show each on its proposal. Every date-decision invite asks which proposed days work on the same calendar, and the Planner sees whole stretches and partial availability.
- Show one primary action for the current person. The Planner can use Ask the Crew on an open decision to feature it. The board keeps the date summary and other ideas accessible.
- A returning member sees their recorded answer and the current question. An expression of interest, support, availability and a final RSVP convey distinct commitments. A changed locked schedule requests a fresh RSVP from existing members.

<a id="flow-03"></a>

### FLOW-03 · Know when an action needs a Collaborator, and keep my place

As a guest, I want to know before I start writing that an action needs a Collaborator, so I never lose what I entered or my place in the Venture.

- Guest availability, RSVP and support work before sign-in. Confirm the saved response and offer private return access plus an optional Save to My Ventures.
- If I'm not a Collaborator, **+ Add an idea** and **Start a side plan** open nothing to write in. A screen says **Only Collaborators can add ideas.** (or **Only Collaborators can start side plans.**) with **Log in or sign up** and **Return to the Venture as a guest**. If I'm logged in, it shows **Ask to help plan** instead of log in, or **Collaborator request sent** once I've asked.
- **Log in or sign up** brings me back to the same place, logged in, with my entry linked and the request ready. Nothing is sent until I tap it. Cancelling sign-in brings me back the same way. Retrying gives one account link and at most one request.
- **Return to the Venture as a guest** leaves me where I was, with nothing changed. Once the Planner approves, the same button opens the form.
- Saving a Venture links the same membership. Keep the original spot, answers and support. From a completed Venture, a guest can also draft a new Venture and sign in at launch.

<a id="crew-10"></a>

### CREW-10 · Invite people from a shared Venture again

As a participant, I want to invite people I met on a particular Venture to another gathering.

- After the gathering, offer Let this Crew invite me again. Saving that connection requires an account; a guest creates one to opt in. Record a revocable choice for this specific Crew. Participation or a prior RSVP alone grants no invitation permission.
- From Invite Crew → Past Crew choose the previous gathering, select individual eligible people, and review the count. A child Venture has its own Past Crew and consent. Parent membership gives no access to its subgroup roster.
- Plan something together again starts a fresh draft from a completed Venture, with eligible people available for selection. Send only on the Planner’s explicit action. Each recipient gets a fresh invitation and chooses whether to join.
- Resolve eligible people by linked identity and recheck permission at send. Dedupe recipients across sources. Keep contact details private, honor withdrawal or blocking and never copy answers or memberships into the new Venture. The inviting Planner never sees a Past Crew recipient's contact details.
- A Past Crew invitation offers **Don't invite me from this person again**. It stops further Past Crew invitations from that person; withdrawing consent stops them from the whole Crew.

## Decisions still open

| Area | Where v0.31 leaves the decision |
|---|---|
| Post-lock guest visibility | Decided December 11, 2026 (D6): one RSVP covers the whole Venture, and opted-in members see the full Plan Board and itinerary, minus the Planner’s private contact data. RSVPing for some days is in the PRD *Icebox*. |
| Messages from ifcancan | ifcancan sends no Crew or Viewer invitations. Reminders come from each person's own calendar app (CREW-11, CREW-12). Messages a person asks for themselves could come later, with consent recorded. Where **Past Crew** sits beside **Invite your Crew** is decided before M8. |
| Transit | Chained Plane, Car, Ship/Cruise, and Train/Bus legs and the 90-minute Shared Transfer Window remain in ideation. |
| Provider expansion | Deeper provider integrations depend on supported access. Easier AI setup, additional providers, and extending suggestions to lodging or activities are future work. |
| Paid links | Dining joined lodging and activities as a paid-link category in v0.28, with **Find a table** as an ifcancan-built link. When to turn them on (D17), the route (D18), links people paste (D19) and the payee (D20) are open in the [implementation plan](implementation-plan.md#4-decisions-needed). |

**Icebox.** The PRD parks *Roll the dice for a date*, *Count me in for some days* and *Photos on Past Ventures* for later consideration.

<a id="after-mvp-v1-0"></a>

## After MVP v1.0 · gated by D17

These stories record the rules in [Paid booking links](prd.md#paid-booking-links). They are outside MVP v1.0 and outside the count of 52. Build them only after Dot turns paid links on (D17). PAID-03 follows the D19 recommendation. If Dot decides D19 differently, update it in the same change.

<a id="paid-01"></a>

### PAID-01 · Know when a link pays ifcancan

As a crew member, I want to know when ifcancan earns a commission from a link so I can decide how to book with that in mind.

- A paid link appears only on a link ifcancan builds on a Plan Board decision, such as **Find a table** on a **Food → Eat out** decision, or as the booking link on an option in a decision for dining (**Food → Eat out**), lodging (**Stay**) or an activity. Invite cards, group cards, Date Decision, Viewer emails and every message ifcancan sends carry no paid link.
- Every option card with a paid link shows a plain label next to the link, such as “Paid link · ifcancan earns a commission if you book through it.” The label never says “affiliate link” on its own. The print one-sheet shows the same label beside the same link.
- A paid link’s tracking parameters carry only an opaque click ID, with no names, emails, phone numbers, Venture titles, dates or destination text. The privacy policy names every commission partner.

<a id="paid-02"></a>

### PAID-02 · Trust the order of ideas

As a crew member, I want ideas ordered by what the crew chooses, not by what pays ifcancan, so the plan reflects our decisions.

- A paid link never changes the carousel order, support counts, the locked choice, or budget math.
- A paid link never changes which provider a search button opens.
- Gemini draft cards ([PILOT-02](#pilot-02)) come out the same whether or not a commission is available. The Gemini prompt never includes commission data.

<a id="paid-03"></a>

### PAID-03 · Keep the link I pasted as I pasted it

As a Planner or Collaborator, I want a link I paste to stay exactly as I pasted it so ifcancan never swaps in its own tracking.

- ifcancan never rewrites a link a Planner or Collaborator pasted. It opens exactly the URL that was saved, with no parameters added or changed.
- Paid links appear only where ifcancan builds the link itself, such as **Find a table** on a **Food → Eat out** decision or a **Find stays** button on a lodging decision.
- A pasted link never shows the paid-link label, because it never pays ifcancan.
