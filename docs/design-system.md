# ifcancan Design System
### Source of Truth

> **ifcancan has its own design identity. WILDSTROM, the look before December 25, 2026, is retired** (Dot, December 29, 2026): no Storm or Daylight, no gold, no Fraunces. The redesign is finished on every screen. Files and folders still named `wildstrom` hold today's styles, and the change log keeps the old name in its dated entries.
>
> `src/wildstrom/tokens.json` is the canonical token source; `tokens.generated.css` is generated and must not be hand edited. `src/theme.css` is the ordered entry point, and component rules live in the modules it imports. Every UI change updates its module, the tokens if affected and this document in the same pull request, and adds a line to the change log (§13).

---

## Plan Board hierarchy

Lead with Venture title and time commitment. Place the date or proposed dates beneath the duration. Use a single primary action for the current person and decision. Present comparable proposals together and place plan-specific durations on their cards. Reserve travel details for plans that use them. [Planning together](user-stories.md#planning-together).

The [Plan Board](plan-board.md) uses a single column. The wordmark and **Adventure planner** mirror the invitation. **All Ventures** and Settings share the ruled row below. The back link uses the volume type. Venture actions sit beside Edit Venture. The cover is the Venture card the Crew receives (§9), with **Invite your Crew** and **Edit Venture** at its top; under the card the same cover holds what the card doesn't show (the optional place, spots and headcount, the time left to opt in) and the other setup actions: budget, **Review dates**, **Add adults and children** and **Add a brief** (PRD v0.47–v0.49). Budget, **Edit Venture** and, while dates are open, **Review dates** stay close to this summary. Editing replaces the summary in place. Use the actions menu for **Print one-sheet**.

- **+ Add to the Venture** opens inline. Show category names beside icons. **Food** includes **Potluck**, **Cook together**, **Order in** and **Eat out**. Reserve **Stay** for overnight plans. **What to bring** opens a single list across days.
- Always lead with **Lock it in**, with **Save as a question** as a link under it. Use **Locked in** and **Open question** as text labels. Preserve the answer when a Food prompt changes.
- **What to bring** separates **Shared gear** from **Bring your own** and switches between **All gear** and **My list**. Show quantities and **Covered** in text. Preserve keyboard focus when an action disappears. Keep the Planner-only preview notice visible until shared access exists.
- Keep the controls usable above the phone navigation at 320px. Test long names, wrapped buttons, visible focus and reduced motion. Board component rules live under `.plan-board` in `src/wildstrom/plan-board.css`, after `planning.css` in the manifest.

## 1. Brand

The product is **ifcancan** (it was ORIVOIR until PRD v0.74). It stays at `orivoir.com` until the move to `ifcancan.app`, just before the R1 pilot. Always lowercase, also at the start of a sentence. The feel is a vintage surf magazine that is still plainly an app (Dot, December 25, 2026): a worn teal cover, stitched frames, fun type, flat shapes. Dot approved this look from their own page, which wins where the earlier mockup PDF differs.

The name has one look and one size on every deep teal header (Dot, December 29, 2026): butter over three stepped shades, on deep teal. On paper (the slide, its chat picture and the one-sheet), where butter can’t be read, the small mark stands beside the name in brick instead (`slideMark` in `svg.ts`; Dot, December 29, 2026). Use no third version. It is drawn, never typed in a font: `src/brand/wordmark.ts` holds its outlines, the two quiet words of the masthead and the small mark (sun over waves on butter), which is also the site icon.

## 2. Color

**One look for everyone** (Dot, December 25, 2026). There is no light mode, no theme setting and no `data-theme`; `npm run check:design` rejects a stylesheet that brings one back.

| Name | Token | Value | Use |
| --- | --- | --- | --- |
| Deep teal | `--surface-100`, `--deep`, `--ink-dark` | `#122E36` | The page, header, phone bar and fields; type on coral, sky and butter |
| Panel | `--surface-200` | `#203E46` | Menus and the invitation card, where something must cover the page |
| Coral | `--coral` | `#F0AC9D` | The primary button, page titles, links, the current tab, errors |
| Sky | `--sky` | `#B0D4DF` | Section headings, what's chosen (`--selected`), focus rings, verified amounts |
| Butter | `--butter` | `#FFE3A0` | The name in the masthead, estimates, notices |
| Frame | `--frame-color` | light type at 72% | The stitched frame and the header's rule |
| Paper, brick | `--paper`, `--brick` | see `tokens.json` | The slide (§9) and every calendar |
| Sun | `--sun` | see `tokens.json` | The sun in the mark |
| Reef | `--reef` | see `tokens.json` | Settled state behind light text |

Coral says *go here or do this*, sky says *chosen* (deep teal on a calendar's paper), butter says *notice this*. Don't use one for another's job.

**The worn page:** two fixed layers sit behind everything on screen, `wear.svg` at 7.2% and `grain.svg` at 8.3% (`primitives.css`). They lift the page to about `#2C4249`; the header, phone bar and fields stay solid. Print has neither.

## 3. Type

| Token | Font | Use |
| --- | --- | --- |
| `--title` | Bebas Neue 400 | Page titles (coral) and section headings (sky), always uppercase |
| `--sans` | Barlow Semi Condensed 400, 500, 700 | Body, buttons, fields, names of Ventures and plans; small labels and weekday names at 500 |
| `--headline` | Fugaz One 400 | Moments only: Home, log in, the invitation, profile initials |

Dot chose Fugaz One on December 26, 2026, in place of Fraunces. Don't use it for titles, sections or text. It comes in one weight and already leans, so never set it bold or italic: a browser would fake both. Accent words change color only.

DM Mono belongs to the slide alone (Dot, December 27, 2026): its dates, deadline, **FROM [NAME]** and film mark. It has no token, so screens can't pick it up; `svg.ts` names it.

The fonts are files in `src/fonts/`, each with its SIL Open Font License text, declared in `src/wildstrom/fonts.css`. No page asks Google for a font. Bebas Neue, DM Mono and Fugaz One have no ʻokina, so `fonts.css` draws that one letter from Barlow Semi Condensed; `latin-ext` files, fetched only when needed, add the kahakō. The Worker draws the link preview with its own Bebas Neue and DM Mono in `src/worker/fonts/`.

Sizes: page title 46 to 72, headline 36 to 88, section heading 28 (34 to 48 on Home), Venture name 22, body 16 to 17, field 16 or more (so phones don't zoom), small text 14, labels 13 with open tracking. Barlow is narrow, so its text runs a pixel larger than a wider font would. Numbers are tabular everywhere, so prices, dates and counts line up.

## 4. Spacing and layout

`--space-2`, `--space-4` and `--space-6` are 8, 16 and 24px. The header, page and footer share a 1280px column. Phones go down to 320px without sideways scrolling.

## 5. Corners

`--radius-xs` 2px, `--radius-sm` 3px (fields, chips), `--radius-md` 10px (frames), `--radius-pill` for buttons, avatars, counts and dots.

## 6. Depth

Flat. Nothing is raised and nothing grows under the pointer; hover changes color only, and a held button presses in by 2%. `--menu-shadow` is for a menu that floats over the page.

## 7. Icon System

### Library

ifcancan uses **[Lucide React](https://lucide.dev)** (MIT license) as its icon foundation.  
No custom SVG files. No generator script. Import and render directly.

- **Package:** `lucide-react`
- **React component:** `src/ui/Icon.tsx`
- **Icon count:** 37 semantic names → 37 Lucide components (all verified 24×24)

### Usage

```tsx
import { Icon } from '@/ui/Icon';

// Inline — inherits color from surrounding CSS context
<Icon name="destinations" size={20} />

// With accessible label (icon has standalone meaning)
<Icon name="flights" size={20} label="Flights" />

// Optional stroke weight override (Lucide default is 2)
<Icon name="settings" size={20} strokeWidth={1.5} />
```

### How Color Works

Lucide icons render via `currentColor` by default. Set color on the icon's container or via the `color` prop for explicit overrides. The `.icon-tile` gradient pattern below is the intended treatment once it is built.

### React Usage

```tsx
import { Icon } from '@/ui/Icon';

// Inline icon (inherits color from surrounding text)
<Icon name="destinations" size={20} />

// Standalone tile with gradient treatment
<div className="icon-tile icon-tile--accent">
  <Icon name="adventure" size={24} />
</div>

// With accessible label
<Icon name="flights" size={20} label="Flights" />
```

### Complete Icon Set

| Name          | Category    | Lucide Component   | Notes                            |
|---------------|-------------|--------------------|----------------------------------|
| adventure     | Navigation  | `Sunrise`          | More evocative than Sun          |
| explore       | Navigation  | `Compass`          | —                                |
| trip          | Navigation  | `Luggage`          | —                                |
| itinerary     | Navigation  | `CalendarCheck`    | —                                |
| destinations  | Navigation  | `MapPin`           | —                                |
| map           | Navigation  | `Map`              | —                                |
| plan          | Navigation  | `ClipboardList`    | —                                |
| bookings      | Navigation  | `Ticket`           | —                                |
| flights       | Navigation  | `PlaneTakeoff`     | More dynamic than Plane          |
| stays         | Navigation  | `BedDouble`        | Better than Bed                  |
| local         | Navigation  | `House`            | —                                |
| cruise        | Navigation  | `Ship`             | Passenger liner silhouette       |
| activities    | Activity    | `Dumbbell`         | Footprints used below for hiking |
| nature        | Activity    | `TreePine`         | Cleaner than Trees               |
| beach         | Activity    | `Palmtree`         | Better ifcancan vibe than Umbrella|
| mountains     | Activity    | `Mountain`         | —                                |
| city          | Activity    | `Building2`        | —                                |
| road-trip     | Activity    | `Car`              | Route is alt                     |
| hiking        | Activity    | `Footprints`       | —                                |
| camping       | Activity    | `TentTree`         | Better than Tent                 |
| cycling       | Activity    | `Bike`             | —                                |
| water-sports  | Activity    | `Sailboat`         | More specific than Waves         |
| wildlife      | Activity    | `PawPrint`         | Better than Bird                 |
| food-drink    | Food/Social | `UtensilsCrossed`  | —                                |
| eating-out    | Food/Social | `Soup`             | Distinct from food-drink         |
| cooking       | Food/Social | `CookingPot`       | Better than ChefHat              |
| party-club    | Food/Social | `PartyPopper`      | Distinct from concert            |
| festival      | Food/Social | `Sparkles`         | PartyPopper taken above          |
| concert       | Food/Social | `Guitar`           | Distinct from party-club         |
| culture       | Food/Social | `Landmark`         | —                                |
| events        | Food/Social | `CalendarDays`     | No conflict with CalendarCheck   |
| favorites     | Utility     | `Heart`            | —                                |
| saved         | Utility     | `Bookmark`         | —                                |
| share         | Utility     | `Share2`           | Better shape than Share          |
| collaborate   | Utility     | `UsersRound`       | Warmer than Users                |
| filters       | Utility     | `SlidersHorizontal`| —                                |
| settings      | Utility     | `Settings2`        | Gear style                       |

---

## 8. Components

- **Buttons** (`primitives.css`): 48px tall pills, Barlow Semi Condensed 700 17px in capitals. `.btn-primary` is coral with deep teal type, one per decision. `.btn` is an outline. `.btn-ghost` is a coral link in sentence case with a button's tap target. `.btn-small` is 44px.
- **Fields:** deep teal fill, 1px `--control-border` outline, 48px tall, bold 14px label above.
- **One choice of two or three** (`.segmented`): a deep track, the chosen part sky.
- **Chips:** outlined with 3px corners; chosen is sky. Status chips use the `--status-*` pairs: dates set is sky, in planning butter on slate, draft plain, booked butter.
- **The stitched frame** (`.card`, `.empty`, the Plan Board's cards): a 2px `--frame-color` line with a 1px dashed line 5px inside it, on the bare page, with no fill. One rule in `primitives.css` draws it; a new panel joins that list. The Plan Board's cover sits between two plain rules, because the Venture card inside it has its own edge.
- **Calendars:** a sheet of paper on every view (Dot, December 29, 2026). `.calendar-picker` lays it down (`--paper` with the faint fibers of `paper.svg`, a card edge and a soft shadow) and re-points the color tokens inside it, so what sits on it is ink on paper and links are brick. The month is Bebas Neue 30px over its weekdays. Chosen days are solid deep teal with 3px corners, because sky is too faint on paper; the days between, and proposed days, are a sky tint, outlined in reef where the Crew taps or the counts show. Counts step sky, reef, deep teal, and the Planner's pick over them is a brick ring. The front page's small calendar (`.how-weeks`) matches.
- **Budget:** verified sky, estimated butter, cushion coral, always with their words.
- **The one-sheet:** ink on white with brick headings, on screen and in print.

## 9. Masthead, Home, header and waves

- **Masthead (Home only, `src/ui/Masthead.tsx`):** the saying repeats across a deep teal band and moves one turn in 12.2 seconds, fading at both edges. **ifcancan** is butter with three stepped shades under it; **ifnocan** is coral and **nocan** sky, each mixed back into the teal. The name leads: the two quiet words are smaller and dim (50% and 46% color). Every letter of them stands where the name's last shade ends, their i and f share one height, the rest share another, and round letters don't dip past a line (`src/brand/wordmark.ts`; its test holds the lines). On phones all three lines land on whole pixels. A tap anywhere on it stops it until the page reloads. With reduced motion it stands still, once and whole. Under it a 44px ruled row keeps **Vol.** (the digits after the PRD version’s decimal point), **Adventure planner** and Settings on screen while the page scrolls (the Settings gear is 16px throughout the app, centered on the label's capitals and flush with the end of the rules, inside a 44px target); from 800px the text links join it.
- On phones through 640px, the masthead and static headers use the invitation’s 64px height and 24px side insets. Home and the Plan Board use the same 44px navigation row. The rules are 36px apart with the lower rule flush against the texture.
- **Header (every other page):** a deep teal bar, 68px (64px on phones), with the drawn name, as in the masthead, at the left and text links and Settings at the right.
- **Home:** at most 1210px wide. Before the first Venture, the printed picture (4:3 on phones, 2:1 beside the headline from 800px; `public/home/`), the headline with its end in coral, one sentence and **Plan something**, then **How it works** (`src/ui/Welcome.tsx`): three steps, side by side from 800px, each a small picture made from the app's own slide and calendar. The pictures are decoration and never look tappable. After that, **Next up** and the next Venture's slide with **Open it**, then rows.
- **Venture rows (`.venture-row`):** thin rules between them, no boxes. A 6:5 printed picture, 104px wide (80px under 360px), in a light line, the title in Bebas Neue sky, then dates, place and budget. The picture is the sea in one of three inks (coral, butter, sky), picked from the Venture's ID so it never changes; the Venture’s photo takes its place (PRD v0.92). Two columns from 800px.
- **Phone bar:** Home, Ventures and Planner on deep teal, each an icon over its label; the current one is coral with a thin rule under it.
- **Lit waves (reusable, from the approved C Waves art, Dot, December 3, 2026):** ifcancan's wave art for any view that needs it, not only the Venture card. Five layered waves along the bottom of a surface, with no sun; the crests catch the light. Reuse this exact drawing; don't redraw it.
  - **Geometry**, in a 1200 × 628 frame (scale the whole SVG to other sizes): the waves have their own band, 170 high from y 458, drawn in a 1440 × 320 space stretched to the band. Each wave is a sine of cubic curves, `[baseline, amplitude, period]` back to front: `[78, -42, 720]`, `[130, 36, 720]`, `[180, -32, 1440]`, `[228, 28, 1440]`, `[272, -20, 1440]`, with control points at each sixth of the period. Paths run 2880 wide, two periods, so a drift loops without a seam. Back waves are shorter, front waves longer, as with distance.
  - **How it prints:** always as a two-ink dot screen (`src/domain/card/svg.ts`): the waves in grays with light along each crest, then pushed to `--deep` and one light ink. The live, drifting version is retired with ORIVOIR's look.
  - **Rules that travel with it:** no wave touches text, and long content never moves the waves. Colors come from `src/wildstrom/tokens.json`.
  - **Where:** the slide's window, the pictures on Venture rows, and a still band along the foot of the log in screen (128px, 172px from 720px).
- **The slide (PRD v0.71, [CREW-07](user-stories.md#crew-07)):** every Venture is a 35 mm slide, drawn once in `ventureSlideSvg` (`src/domain/card/svg.ts`), 1200 wide, in three uses that share one mount.
  - **The mount:** `--paper` lightened toward its upper left, 28px round corners, faint fibers, turned -1.2°. Its lower edge shows the layers of card, with a dark shadow under it, and a line of light runs along the window's lower edge (Dot's picture, December 26, 2026). **MADE WITH ALOHA** pressed into the top, a coral cross, **35 MM / 01** up the left side, the mark and the name in brick at the foot, and a small arrow. When the dates are long, the mark stands alone. These marks are decoration; nothing depends on reading them.
  - **The title:** Bebas Neue capitals in `--brick`, rubber-stamped (Dot, December 26, 2026): flat ink with soft, slightly uneven edges, thinner in places, and faint specks that never break a stroke. No drop shadow, only a hairline of light under the ink. **FROM [NAME]** sits in the top right corner in DM Mono 34px. **MADE WITH ALOHA** is pressed in without ink: shade inside the upper edge of each letter, light below it. Its plain capitals are Archivo Medium drawn as outlines, so nothing loads another font; they stand 3 apart, a little left of center and tipped 2.2° more than the mount. Always one line: a long title shrinks, then ends at a whole word with “…”. Bebas Neue has no ʻokina, so the picture draws it with the opening quote.
  - **The window:** the lit waves in grays with light along each crest, under an 11px dot screen turned -19°, then pushed to two inks, `--deep` and `--sky`. It is 900 × 600, a real slide's 3:2, with wide margins for the words and marks (Dot, December 28, 2026, PRD v0.91): it sits 14px under the title's line and never moves. A Venture's photo fills it in film colors, not two inks: saturation 0.82, blacks lifted, a little warm (PRD v0.92). While it loads the window is `--deep`; if it can't load, the waves show. The slide is still.
  - **The foot:** DM Mono in `--ink-dark`, with Lucide's `lock` before a locked date.
  - **Uses:** `board` (1200 × 1048: dates with weekdays, then the deadline), `invite` (1200 × 990: dates without weekdays, because the sentence under it has them) and `chat` (1200 × 960, the link preview: the `invite` slide whole, 1050 wide, on `--deep`, so the ground shows on both sides). On **Home** and the Plan Board the slide is at most 540px wide. The Worker draws `chat` with its own copies of Bebas Neue and DM Mono (`src/worker/fonts/`) and leaves emoji out, which those fonts can't draw. The invite page's `theme-color` is `--deep`, a hint for the bar a chat draws under the preview.
  - `src/domain/card/layout.ts` holds every size. Text keeps 100px clear at the sides and never reaches the window.
- **The invitation page ([CREW-01](user-stories.md#crew-01)):** the slide, the question in the headline face with its last words in coral, one 18px sentence with the dates in bold, the answer in a stitched frame, then a centred coral link. The two RSVP pills share a row and stack under 360px.
- **Save status:** the sync badge sits under the Venture title, not in the header.

---

## 10. Motion

Color and border changes take 120 to 150ms, fades 200ms, panels 280ms with `cubic-bezier(.2,0,.2,1)`. Animate `transform` and `opacity`, not layout; parts that expand are the one exception (Dot, December 23 and 26, 2026). Anything decorative runs only inside `prefers-reduced-motion: no-preference`.

**Everything that expands uses `Reveal`** (`src/ui/Reveal.tsx`, styles in `reveal.css`), never a bare `{open && …}`, `hidden` or `<details>`. This is the treatment for every new expanding part added to the app (Dot, December 26, 2026), and `src/ui/Reveal.guard.test.ts` fails when a toggle opens something without it. The space opens through `grid-template-rows` while the content rises 64px into it and fades in, all over 500ms `cubic-bezier(.5,1,.89,1)`; closing plays it back, and a tap halfway turns it around. The timing and direction come from [the wallet Dot picked](https://codepen.io/gokulramesh94/pen/RwrzJGr) (GSAP, 0.5s, its default ease), rebuilt in CSS with no new dependency.
- `lazy` keeps content only while it's open: for forms, and for a button and the form that replaces it (one `Reveal` each, so one closes as the other opens).
- `enter` opens content as it arrives, such as the months **Show more months** adds.
- `Details` is the same motion on a native `<details>`.
- `scrollWhenRevealed` waits for the full height before scrolling to something inside.
- Anything slow to draw that moves as a part opens, such as the slide with its print texture, gets its own layer (`will-change: transform`), so it isn't drawn again on every frame.
- Closed content is skipped by the browser (`content-visibility: hidden`), so closed days on a long Venture cost no layout or drawing.
- Don’t write a second expanding animation or change the timing in one place. Change `Reveal` and `reveal.css`, and everything follows.
- The ⋯ menu floats over the page, so it only fades and rises 16px over 280ms.

## 11. Accessibility

Text needs at least 4.5:1 and a control's edge 3:1. Computed from the token values, taking the page as `#2C4249`, its average with the texture:

| Pair | Ratio |
| --- | --- |
| Light type on the page | 9.5 |
| Coral on the page | 5.6 |
| Sky, butter on the page | 6.7, 8.5 |
| Deep teal on butter, sky, coral | 11.4, 9.1, 7.6 |
| On a calendar's paper: brick, quiet days, reef lines | 4.9, 5.3, 5.6 |
| Field outline on the page | 4.4 |

- **Focus:** `outline: 2px solid var(--focus-ring); outline-offset: 2px` on `:focus-visible`.
- **State never rests on color alone:** `aria-pressed`, `aria-current`, weight or words carry it too.
- **Icons:** `aria-hidden="true"` when decorative, a label when the icon carries meaning. Tap targets are 44px.
- **Fields:** always a real `<label>`.

## 12. Files and guardrails

- Edit colors and type in `src/wildstrom/tokens.json` only, then run `npm run sync:design`. CI's `npm run check:design` rejects stale CSS, missing imports, unknown variables and theme rules.
- Put a rule in the module that owns the component: masthead, header and `.wordmark` in `shell.css`; buttons, fields, chips, headings in `primitives.css`; pointer transitions in `editorial-controls.css`; Home, Venture rows and the phone bar in `home-layout.css`; `@font-face` in `fonts.css`; everything that opens and closes, with its toggles and chevrons, in `reveal.css`. No override layer at the end of the manifest.
- `plan-board.css`, `month-calendar.css`, `proposed-dates.css` and `time-range.css` keep every selector inside their own root.
- `npm run dev`, then `/wildstrom.html`, shows the components with made-up data. It isn't in the production build.
- `VentureCard` only presents; its parent owns actions and storage.
- **The visual parity gate is retired.** It held every screen to the look of #57, which this redesign replaces on purpose. [`e2e/appearance.spec.ts`](../e2e/appearance.spec.ts) now checks the new look: one palette whatever the device prefers, fonts from the app's own files, steady calendar sizes and no sideways scrolling at 320px. Screenshots at phone and desktop widths go to Dot with each step.

## 13. Change Log

| Date       | Change |
|------------|--------|
| 2026-12-31 | PRD v0.110 ([CREW-11](user-stories.md#crew-11)): **Add to calendar** in the invitation’s box is a `.signin-primary` with Lucide `CalendarPlus`, and **Subscribe** a `.signin-secondary` under it (`.invite-calendar` in `sign-in.css`), at the RSVP buttons’ size. No new token. |
| 2026-12-31 | The privacy policy and terms (`.legal-page`, `primitives.css`): 17/26px text in a 720px column. Quiet links to them in the footer (`.footer-legal`), and `.agree-note` under the log in and invitation buttons. Hidden until both are published |
| 2026-12-30 | PRD v0.106 ([CREW-08](user-stories.md#crew-08)). **Change the RSVP date** is a contents-list row on the Plan Board (`.list-row`) that opens in place with `Reveal`; its day at the right never wraps. No new tokens. |
| 2026-12-29 | PRD v0.105 ([LAUNCH-01](user-stories.md#launch-01), [LAUNCH-06](user-stories.md#launch-06)). The board uses the invitation’s brand row and Home’s rules. All gears are 16px in 44px targets. The board keeps sharing in Invite your Crew. |
| 2026-12-29 | PRD v0.104 ([CREW-07](user-stories.md#crew-07), [LAUNCH-01](user-stories.md#launch-01)): **Add a photo** is a `--deep` pill with coral words in the middle of the slide's window; the whole window is its button. With a photo, a smaller **Photo** pill sits in the window's lower right corner. Both are placed by `windowPlace` (`layout.ts`) and turned with the slide; they're controls over the drawing, never part of the card people get. Framing moves to the app's first modal, a native `<dialog>` (`.photo-dialog`, `venture-card.css`): `--deep`, a `--line` border, 480px at most, a 200ms fade. No new token. |
| 2026-12-29 | M4 polish: paragraphs no longer end on a one-word line (`text-wrap: pretty` on `p` in `base.css`), and the nudge card’s title breaks evenly. No token or copy changes. |
| 2026-12-29 | PRD v0.103 ([CREW-06](user-stories.md#crew-06)): **Bringing anyone?** on the invitation is a `.reveal-link` over a `Reveal`, holding a stepper (`PartySize.tsx`, `.party` in `sign-in.css`): two 44px outlined circles around a 22px number. No new token. |
| 2026-12-29 | PRD v0.102 ([DATE-02](user-stories.md#date-02)): the invitation’s line about added days (`.invite-new-dates` in `planning.css`) sits over the calendar at 17px. **Who** reuses its small line under an answer. No new token. |
| 2026-12-29 | PRD v0.101 ([CREW-11](user-stories.md#crew-11)): **Get a reminder before [the deadline]** is a `.list-row` that opens with `Reveal` (`.reminders` in `planning.css`), under the answer on the invitation and last in the Plan Board’s cover. **Subscribe** is outlined and **Add to calendar** is flat; alone, the file’s button is the outlined one. No new token. |
| 2026-12-29 | PRD v0.100 ([CREW-12](user-stories.md#crew-12)): the Planner’s nudge card reuses **Let your Crew know**’s part of the Plan Board’s cover (`.let-crew-know`, with `.nudge`) and its message choices. While it shows, **Invite your Crew** gives up the coral, so there’s one main button. No new token. |
| 2026-12-29 | PRD v0.99 ([CREW-14](user-stories.md#crew-14), [CREW-15](user-stories.md#crew-15)): **Delete account** is the last `.list-row` in **Settings**, coral (`.danger`), and opens in its place with `Reveal` (`.delete-account` in `planner-layout.css`). Every step that can’t be undone is an outlined coral pill, never the filled primary, beside a plain **Keep my account**; what’s booked is butter. **Your account is deleted.** uses the sign-in page’s frame and lit waves, and **Delete my answer** sits under a guest’s answer (`.delete-answer` in `sign-in.css`). No token changes. |
| 2026-12-29 | PRD v0.98: every calendar is a sheet of paper, from Dot's mockup (§8). Weekdays move under each month's name. **Start date** and **End date** are two lines at 14px, up from 11px on phones. New file `paper.svg`; no new token. |
| 2026-12-29 | The Settings gear in Home's ruled row is 16px, down from 22px, so it sits in line with **Adventure planner**, and the row is 44px tall, down from 54px, which takes about 30% off the space above and below its line (Dot). Other headers keep 22px. No token changes. |
| 2026-12-29 | PRD v0.96, docs only: this document is the ifcancan design system. The WILDSTROM name is retired; no token, style or file name changes. |
| 2026-12-29 | PRD v0.95: one wordmark. Every header's name takes the masthead's butter and stepped shades (`NameArt` in `Masthead.tsx`, `NAME_SHADES` in `wordmark.ts`), at exactly the masthead’s size on every screen (one shared `font-size` in `shell.css`). The slide keeps its mark and brick name, and the one-sheet takes the same pair in place of its ink name. No token changes. |
| 2026-12-28 | PRD v0.94 ([CREW-05](user-stories.md#crew-05)): the people count under the card (`.board-people`) is one coral link to **Who**, no longer ink with a link at its end. |
| 2026-12-28 | PRD v0.93 ([CREW-13](user-stories.md#crew-13)): a cancelled Venture's slide has **CANCELLED** in a `--brick` stamp, tipped by hand, where its dates were, over the waves. **Cancel Venture** is the last row of **Edit Venture**, in `--danger`, and its question opens in its place. Two messages to pick from are `.let-crew-choices`: rows with a round mark, the chosen one outlined in `--selected`. |
| 2026-12-28 | PRD v0.92 ([CREW-07](user-stories.md#crew-07)): a Venture's photo fills the slide's window and its row's picture, in film colors. **Add a photo** (**Photo** once there is one) is a `.board-link` right under the card, never on the picture. Its panel (`.card-photo-panel`, `venture-card.css`) opens with `Reveal`: `.list-row` choices, or the photo in a 3:2 frame with a 2px `--ink` line and a **Move** slider in `--selected`. No new token. |
| 2026-12-28 | PRD v0.91 ([CREW-07](user-stories.md#crew-07)): the slide takes a real 35 mm slide's proportions, a 900 × 600 window (was 332 to 352 tall) with room around it, on every view. Its title is up to 128px (was 108) and **35 MM / 01** stands midway between the edge and the window. The chat's picture is the same slide on `--deep`, 1200 × 960 (was 628). Venture rows' pictures are 104px wide and 6:5 (were 112 × 78), 80px under 360px, so titles keep their room. No new token. |
| 2026-12-28 | PRD v0.90: **Help plan it** (`.crew-join`) is the one butter box, with a dark button. Ideas carry a lightbulb and butter text (`.crew-ideas`, `.crew-suggest`). Parts of a day are small butter headings in the title font (`.board-part`, `.crew-plan h4`), and `.when-picker` chooses one with chips. |
| 2026-12-27 | PRD v0.88: small labels, weekday names, times and the sign-in code move from DM Mono to Barlow Semi Condensed 500, a size larger because Barlow is narrower. DM Mono stays on the slide only, and the `--mono` token is gone. The one-sheet's thin rules darken to `#8C9698` so home printers keep them. |
| 2026-12-26 | PRD v0.85 ([LAUNCH-01](user-stories.md#launch-01)): `--headline` is Fugaz One; the Fraunces files are gone. The masthead's **nocan** is redrawn in Fugaz One, and **ifnocan** and **nocan** stand on the name's foot, smaller and dimmer than the name. `.welcome-title` is 56 to 88px. |
| 2026-12-26 | PRD v0.84, ifcancan redesign step 5. The Plan Board’s setup rows become the shared `.list-row` in `primitives.css` (50px, a coral icon, ink text, a chevron when it opens or leads somewhere, an optional `small` for its current value), grouped in `.list-rows`, which rules between them. **Budget**, **Edit Venture** and **Settings** use them; a framed card is left for what stands apart (the account, the budget panel). `.budget-pill` and `.detail-row` are gone. `.segmented` buttons are 44px. The one-sheet’s heading is the drawn wordmark in ink, and its small text is `--ink-muted`. No new token. |
| 2026-12-26 | PRD v0.83: one expanding motion everywhere (§10). `.reveal` moves from an 8px slide down over 280ms to a 64px rise and fade over 500ms, clips only while closed or moving, and takes no room in a stack when closed. Chevrons turn over the same 500ms. The rules move from `planning.css` to their own `reveal.css`. No token change. |
| 2026-12-26 | PRD v0.82, ifcancan redesign step 4. **Plan Board:** one top row (**All Ventures**, the label, the menu); **Invite your Crew** is the page's one coral button until its panel opens right under it, above the card (`.invite-panel`), where the button becomes an outlined **Close invite** and **Share** takes the coral; setup actions are `.board-row`s (50px, ruled, ink text, coral icon, chevron) and `BudgetPill` takes `row`; day titles are Bebas Neue 28/30 in `--heading`. **Who:** the list comes first, an RSVP is a `.stamp` (DM Mono 13px, outlined, turned -1.5°, `--butter` for **Going**), and **Remove from Crew** is quiet. **Calendars:** days are 44px, or the column's width under about 350px; the lightest count fill is 38% `--selected`; on **Review dates** the proposed band has an outline. **Review dates**, **Who** and **Budget** share `.trip-page`: way back and menu on one row, save status at the foot. The budget panel no longer slides 80px down over what follows it. No new token. |
| 2026-12-26 | PRD v0.81 ([LAUNCH-01](user-stories.md#launch-01)): the idea chips leave **Set the Scene**. No token change. |
| 2026-12-26 | PRD v0.80 ([CREW-07](user-stories.md#crew-07)): **FROM [NAME]** on the slide, DM Mono 34px in `--ink-dark`, right-aligned in the top right corner across from the coral cross, clear of **MADE WITH ALOHA**. `PICTURE_DESIGN` is 6. |
| 2026-12-26 | PRD v0.78 ([LAUNCH-01](user-stories.md#launch-01)): `.idea-step` in `wizard.css`, the first step of the launch wizard. The slide sits between the name and the place, or in its own column from 900px, where the step widens to 1040px. No new tokens. |
| 2026-12-26 | PRD v0.77 ([LAUNCH-01](user-stories.md#launch-01)): **How it works** on phones: 44px between steps (was 28), 18px between a picture and its words (was 12). |
| 2026-12-26 | PRD v0.75 ([LAUNCH-01](user-stories.md#launch-01)): the first visit explains the app. `.how`, `.how-steps`, `.how-ideas`, `.how-chat` and `.how-weeks` in `home-layout.css`; a larger `.welcome-title` (52 to 88); section headings over **Next up** and **Past**. |
| 2026-12-25 | PRD v0.74, ifcancan redesign step 3 with the new name. Masthead, new **Home** and Venture rows, drawn name and mark, new site icon, printed sea on log in. `Landscape`, `LitWaves`, `lit-waves.css`, the 28 `--landscape-*` tokens, `.hero-card`, `.trip-row` and the old hero pictures are gone. New tokens `--sun` and `--cover-inset`. |
| 2026-12-26 | [CREW-07](user-stories.md#crew-07): the slide's lettering is easier to read and looks stamped, on Dot's request: flat, slightly uneven stamp ink in place of the heavy white wear, and **MADE WITH ALOHA** pressed into the mount without ink, in plain grotesque capitals set slightly askew. The mount follows Dot's picture: round corners, paper fibers and a layered card edge. The waves stay printed in dots, Dot's choice over colored ones. The window is taller and sits right under the title, and the link preview's slide has the dates (PRD v0.73). Venture titles stay on one line and end in “…”, on the slide and in the lists. |
| 2026-12-25 | [LAUNCH-01](user-stories.md#launch-01): the sun and waves are gone from **Home**'s hero, on Dot's request, ahead of redesign step 3. `Landscape`, its styles, its tests and its SVG are removed; the `landscape` colors stay for the lit waves. |
| 2026-12-25 | Review of redesign step 2 (PRD v0.72). On the invitation, the calendar is a plain well inside the stitched frame with its proposed days at 3:1, a saved RSVP is sky with a check, and a date never breaks across lines. The slide's deadline is larger. No new token. |
| 2026-12-25 | PRD v0.71, ifcancan redesign step 2. The Venture card is now a 35 mm slide on the Plan Board's cover, the invitation and the link preview; the invitation page follows Dot's approved mockup. The `card` colors, Fraunces 300 and 400 and DM Sans are gone. No new token. |
| 2026-12-25 | PRD v0.70, ifcancan redesign step 1, the foundation. One look for everyone: Storm, Daylight, Auto and the theme setting are gone. The vintage-issue look Dot approved from their own page: worn teal, coral pill buttons, stitched frames; Bebas Neue, Barlow Semi Condensed, DM Mono and one cut of Fraunces, all self-hosted; new fields, chips, header and phone bar. The #57 parity gate is retired. Sections 1 to 6, 8 and 10 to 12 rewritten; the lines below describe the look before this. |
| 2026-12-24 | PRD v0.66 ([CREW-05](user-stories.md#crew-05)): the Plan Board cover's top row is **Invite your Crew** and **Edit Venture** (`.board-link` with Lucide `Pencil`, right-aligned to the Venture card's edge); **Who** leaves it. The last part of the people count under the card is a `.board-link` to **Who** (`.board-people` in `plan-board.css`), at the count's own size with a 44px tap target. Existing tokens only. |
| 2026-12-24 | PRD v0.65 ([CREW-08](user-stories.md#crew-08)): **Who** lists **Didn’t respond** last with **Let back in** (the outlined small button). `.who-note` in `planning.css` puts a line under a whole row, level with the name. No new token. |
| 2026-12-24 | PRD v0.67 ([CREW-04](user-stories.md#crew-04), [CREW-05](user-stories.md#crew-05)): a full Venture’s invitation leads with the log in choices (**Ask for a spot** once signed in), and reuses the saved-answer ring for **[Planner] has been notified.** and **There’s room for you.** and the sign-in box for the email choice, **Already answered?** and **Open Plan Board**. `.spot-requests` in `planning.css` lists who asked, above **Invite your Crew** on the cover and at the top of **Who**. No new token. |
| 2026-12-24 | PRD v0.68 ([CREW-05](user-stories.md#crew-05), [CREW-08](user-stories.md#crew-08)): `.notices` in `planning.css`, a card above the hero on **Home** with one line and one button per notice, and `.nav-count` in `shell.css`, the accent pill beside **Home** in the header and at the icon’s corner on the phone’s bar. **Ask to come back** reuses the full Venture’s request screens. No new token. |
| 2026-12-23 | PRD v0.63 ([DATE-03](user-stories.md#date-03), [LAUNCH-06](user-stories.md#launch-06)): the counts per day can be tapped; the ring marks **Your pick**, and `.lock-choice` (`planning.css`, replacing `.stretch-lock`) holds the full-width button that names the date, with Lucide `Lock`. A count's fill no longer changes on hover (`month-calendar.css`). **Share** in the header is an outlined `.btn` with Lucide `Send`, and its menu `.header-share-menu` hangs under it (`shell.css`); under 380px it shows the icon alone. The Plan Board's leading date uses `.board-link` with `CalendarCheck`. Existing tokens only. |
| 2026-12-23 | PRD v0.62 ([DATE-01](user-stories.md#date-01), [DATE-03](user-stories.md#date-03)): each best stretch's row has Lucide `ChevronDown` in `--accent`, turning like **See who**'s, and the first starts open. The ⋯ menu opens rightward (`.trip-menu-list.from-left`) when its button sits at the left edge under a long title, so it stays on the screen. Existing tokens only. |
| 2026-12-23 | PRD v0.60 ([CREW-01](user-stories.md#crew-01)): the invitation page's **Saved** confirmation, `.invite-saved` in `sign-in.css`: a row with Lucide `CircleCheck` in the accent, ink text and a 1px accent ring (so it stands apart from the private-link box below it), fading up 4px over 200ms only without reduced motion. No token changes. |
| 2026-12-23 | M4 part 3 ([DATE-03](user-stories.md#date-03), PRD v0.61): the **Lock this time** panel (`.lock-date`) and its button inside an opened stretch (`.stretch-lock`) in `planning.css`; the Venture card shows a lock beside locked dates (§9); **Share the date** is a primary button in `.invite-head` (`plan-board.css`) with **Not shared yet** / **Shared** beside it (`.invite-shared`, `planning.css`). **Change the date**'s calendar shows the counts per day with the existing heat steps and legend. Existing tokens only. |
| 2026-12-23 | M4 part 2 ([DATE-01](user-stories.md#date-01), PRD v0.59): **Review dates**' **Who can make it?** is a title button (`.reveal-toggle`: the card's h3 type in `--ink`, the answer count right-aligned in DM Sans 500 13/18 `--ink-soft`, a Lucide chevron that turns over when open) that opens the card. `.reveal` (in `planning.css`) opens content under its toggle: the height follows the content through `grid-template-rows` 0fr→1fr over 280ms `cubic-bezier(.2,0,.2,1)` (the panel-slide timing) while the content slides down 8px and fades in (200ms `ease`, 80ms late); closed content is `inert` and hidden once closed; a 4px inset keeps focus rings and day rings inside the clip. All of it sits inside `prefers-reduced-motion: no-preference`. It animates height, which §10 otherwise avoids, because Dot chose this style and a jump would move everything below. Inside: the counts calendar, then the best stretches as hairline rows (`.best-stretches`, `.stretch-list`, `.stretch-option` 44px tall, dates DM Sans 600 15/22 in `--ink`, the open one in `--accent`, the summary 500 14/20 in `--ink-soft`; `.stretch-who` opens the same way), then **See who** (`.reveal-link`, accent DM Sans 600 14/20, 44px tall) opening the answers as pills (`.response-pills`: `--surface-200` with a `--line` border, DM Sans 500 13/18 in `--ink-soft` with the name 700 in `--ink`; a pending answer is dashed on no fill). The counts calendar rings the open stretch with the grid's existing `current` look, and its legend adds a ringed key (`.crew-key.ringed` in `proposed-dates.css`, a 2px `--ink` ring). Existing tokens only; the showcase adds the card. Screenshots: Storm and Daylight at 390px and 1280px, closed and open, and a phone film of the opening. |
| 2026-12-23 | PRD v0.57 ([DATE-03](user-stories.md#date-03), [LAUNCH-03](user-stories.md#launch-03)): **Change the date** and **Let your Crew know** inside the Plan Board's cover (`.change-date`, `.let-crew-know`, `.let-crew-message`, `.let-crew-reminder` in `plan-board.css`; the same message box on **Who** in `planning.css`). Panel headings are Fraunces 600 20/25, like Edit Venture's, with `scroll-margin-block` so the sticky header never covers them when focus moves there. The message box is `--paper` with a `--line` border and `--radius-md`, in `--ink`. The shared month grid gains a `was` day look (`.mc-day.was`): a 2px dashed `--ink-muted` ring inside the 40px day, marking the date being changed under any new selection; it changes no existing day. Existing tokens only. Screenshots: Storm and Daylight at 390px and 1280px. |
| 2026-12-21 | Refactor, no visual change: `layout-compat.css` is retired and its rules moved to their owning modules (§12); `.app-header` is one rule plus one phone rule in `shell.css` (it was split across six rules in five modules); the base `.btn` recipe is one rule in `primitives.css`. Removed declarations that a later identical selector always overrode, and selectors for classes no screen uses any more (the travel tools removed in PRD v0.56, the old step tabs, trip cards and month table). The documented legacy examples (`.icon-controls-pill`, `.brief-block`, `.brief-card`, `.btn-cta-landscape`, `.btn-sunlit`, `.btn-choose`, `.tag-good`) stay. About 1,150 fewer lines of CSS; the built stylesheet drops from 97.5 kB to 81.3 kB (18.8 kB to 15.7 kB gzipped). No token changes; parity passes. |
| 2026-12-20 | PRD v0.53 ([LAUNCH-02](user-stories.md#launch-02), [LAUNCH-03](user-stories.md#launch-03), [CREW-06](user-stories.md#crew-06), [CREW-09](user-stories.md#crew-09)): one month grid, `MonthCalendar`, for all four calendars, with rules in the scoped `month-calendar.css` (every selector under `.month-calendar`, loaded by the parity gate in both passes). Rows are 48px with 40px round days (DM Sans 500 14px; solid days 700). Months stack in a scroll box (`.mc-scroll`, at most 392px or 60vh, sticky month titles, **Show more months** as an accent text button) instead of paging. A range is one band, `--accent` at 18% behind the row, rounded at its ends and at the edge of each week; its first and last days, and chosen days, are solid `--accent` with `--on-accent` text. Today is a 4px dot in the text colour. Days not proposed use `--ink-muted` and aren't buttons; past days are disabled at 60%. Counts: `--accent` at 30% (ink text), 82% and 100% (`--on-accent` text) mixed with `--surface-100`; the middle step is 82%, not the mockup's 70%, so its text keeps 4.5:1 (about 5.1:1 Storm, 4.8:1 Daylight, calculated). The red ✕, the dashed struck cell, the month arrows and the `.in-range` / `.selected` day styles are retired; their rules are removed from `wizard.css` and `editorial-controls.css`. Proposed runs are tinted pills with a 44px ✕ button (`.proposal-remove`); the Crew legend uses round swatches (`.crew-key`). The showcase shows all four modes. No token changes. |
| 2026-12-20 | PRD v0.54 (CREW-07): the link-preview picture is `previewCardSvg`, the title alone over the lit waves; the full card stays the Plan Board cover and the invitation page's card. The wave band is shared through `waveDefs` and `waveBand` in `src/domain/ventureCard.ts` (the cover's SVG is byte-identical). The site icon gains PNG and ICO copies for link previews. |
| 2026-12-20 | PRD v0.54 (CREW-07): invite pages set `theme-color` to the front wave's darkest aqua (`--landscape-ridge-front-5` in Storm) instead of `--surface-100`, for the bar a chat draws under the link preview (Dot); the picture keeps its navy ground. An existing token; no new token. |
| 2026-12-20 | PRD v0.55 ([LAUNCH-02](user-stories.md#launch-02), [LAUNCH-03](user-stories.md#launch-03)): the shared calendar's scroll box (`.mc-scroll`, its 392px / 60vh cap, `overscroll-behavior: contain` and sticky month titles) is removed, so months sit in the page and a swipe on them scrolls the page. **Show more months** and the new **Show earlier months** are the same `.mc-more` accent text button (44px tall, 4px margin). The Schedule calendar's height now follows its two months instead of a fixed box. No token changes. |
| 2026-12-19 | DATE-04 (M4 part 1): a fixed-date invitation shows **Count me in** and **Can’t make it** under the name field, reusing `.signin-primary` and `.signin-secondary`; once answered, the chosen one takes the primary style and `aria-pressed`. The invitation card shows the date and **Count you in? Respond by: [RSVP by]** in the existing `.invite-dates` and `.invite-deadline`. **Who** adds an attendance line in `.small`. No CSS or token changes. |
| 2026-12-19 | CREW-07 (M3 part 3): the Worker draws the link-preview image from `ventureCardSvg` with resvg and static DM Sans 500/700 and Fraunces 300/400 files bundled with it (`src/worker/fonts/`). Measured on the rendered image: Storm dates stay at 4.84:1 or more under the glow at full strength. No token or style changes. |
| 2026-12-19 | PRD v0.50: the cover's order is **Invite your Crew**, the card, **Add adults and children** (in `.board-setup-invite`, before the panel), the panel, **Add a note**, then **+Set budget** / **Edit Venture** / **Review dates**. No CSS values or tokens change beyond the group's spacing. |
| 2026-12-19 | Plan Board cover: the Venture card sits right under **Invite your Crew** (no top margin; the link's 44px tap target leaves about 12px), so the two read as one (Dot). No token changes. |
| 2026-12-18 | PRD v0.49: **Add adults and children** and **Add a brief** move inside the cover with the other setup actions, in `.board-setup` under the card (and under the panel's divider when it's open). The card's wordmark drops from Fraunces 400 34px (tracking 5.5) to 22px (tracking 3.6), like a chat app's site label. No token changes. |
| 2026-12-18 | PRD v0.48: the cover no longer repeats the card's dates or length; the duration line, the date line and the `.board-decide` dashed pill are gone from the board. No CSS or token changes. |
| 2026-12-18 | PRD v0.47: the Plan Board's cover is now the Venture card itself (full width of the cover, `.venture-card-preview`), under **Invite your Crew**, so the title, dates and waves no longer appear twice. The **Plan Board** label and the actions menu move above the cover (`.board-heading`); the title stays as a visually hidden `h1`. The cover drops its own `LitWaves` band and bottom padding (12px 24px 20px; 8px 16px 16px on phones), and the panel opens under a 1px `--line` divider (`.invite-panel`). `.venture-card-preview` moved from `screen-components.css` to its own `venture-card.css`, which the WILDSTROM parity test compiles beside the board's rules. On **Who** the card still opens with the panel. No token changes. |
| 2026-12-18 | M3 part 2 ([CREW-07](user-stories.md#crew-07)): the Venture card is drawn as one 1200 × 628 SVG by `src/domain/ventureCard.ts`, which reads every colour from `tokens.json` (Storm `--surface-100`, Daylight `--surface-200`; `--ink`, `--ink-soft`, `--accent`, Storm dates in `--flare` and Daylight dates in `--accent`; the lit waves' ridge and sun tokens from §9). The lit waves' geometry moved to `src/domain/litWaves.ts`, shared by `LitWaves` and the card, so neither redraws it. Layout: a 64px inset; the wordmark (Fraunces 400, 22px since PRD v0.49, tracked, the V in `--accent`) and **FROM [NAME]** (DM Sans 700 21px, tracked caps, `--ink-soft`) at the top; the title in Fraunces 300 from 8.8% down to 4.3% of the width; proposed dates as outlined pill chips (DM Sans 500, 3.3%, 2px stroke) or locked dates as one line (3.8%); the deadline in DM Sans 700 34px after an 8px `--accent` dot; nothing with text below y 430, above the waves' band at y 458. The glow is a blurred copy of the title (and Storm's dates) in `--landscape-sun-core-1` at 32% (Storm) or 16% (Daylight title only). **Invite your Crew**'s panel shows it as `.venture-card-preview` (at most 600px wide, `--radius-md`, a 1px `--line` border). No token changes. |
| 2026-12-18 | M3 part 1 ([LAUNCH-05](user-stories.md#launch-05), [LAUNCH-06](user-stories.md#launch-06)): **Invite your Crew**'s panel adds a small primary **Share**, a fixed-date **RSVP by** date field and, on a computer, a `.actions` row (`.invite-menu`) of **Copy invite** (small button), **More apps** and **Email** (small ghost buttons). A blocked clipboard shows the invite in a standard read-only field, selected. On **Who** the same panel is a `.card`. On the board, **Who** sits beside **Invite your Crew** in `.invite-head` (a wrapping flex row, 24px gap) in `plan-board.css`, instead of running into it. Signed out, the homepage hero wraps **Start a Venture** and an outlined **Log in** in `.hero-actions` (a wrapping flex row, 12px gap) in `home-layout.css`; the signed-in and browser-only hero is unchanged. No token changes. |
| 2026-12-17 | M2 part 5 ([CREW-05](user-stories.md#crew-05), [CREW-09](user-stories.md#crew-09)): **Who** rows (`.who-list`, `.who-row`, a 40px `.profile-avatar`, **Remove from Crew** as a small ghost button with an inline confirmation) in `planning.css`. Review dates' counts per day reuse the Crew calendar grid read-only (`.day-counts`, at most 360px wide): each proposed day shows its count beneath the date, and days someone can make take the in-range tint; rules in `proposed-dates.css`. No token changes. |
| 2026-12-17 | M2 part 4 ([CREW-01](user-stories.md#crew-01), [CREW-06](user-stories.md#crew-06)): the invitation page reuses the log in screen's layout and wordmark (`.invite-screen`, `.invite-card` with the **lit waves** in an 80px band under 104px of bottom padding, so no crest reaches text), rules in `sign-in.css`. The Crew calendar reuses the proposed-dates grid (`.proposed-dates.crew-calendar` in `proposed-dates.css`): days not proposed carry a red ✕ in `--danger` and a one-line legend. The card follows the visitor's theme until M3 stores the Planner's. No token changes. |
| 2026-12-17 | Plan Board (LAUNCH-04): **Invite your Crew** sits under the cover in the same row style as **Add adults and children** (`.board-invite`, a `.board-brief`), with **Max crew opt-ins** as a standard field. Spacing rules in `plan-board.css`; no token changes. |
| 2026-12-17 | Plan Board cover (PRD v0.43): open dates of any length now sit in the dashed `.budget-pill.unset` pill (**Decide which dates · [dates]**), as one-day Ventures already did. No CSS or token changes. |
| 2026-12-17 | Plan Board cover (PRD v0.42): the cover's waves are now the **lit waves** (`LitWaves`, lit from above the title), in a 72px band at the foot of the cover (60px on phones) with 24px of clear space above, so no crest reaches the text or links (§9). The cover is taller to fit them, and its text, the date pill and the links follow one spacing rhythm. The WILDSTROM parity test now compiles `lit-waves.css` beside the board's rules. **+Set budget** lines up with **Edit Venture** and **Review dates**. **Add adults and children** and **Add a brief** sit as one group under the cover. A one-day Venture's open dates reuse `.budget-pill.unset` for **Decide which day and time**. The one-day list drops the day divider. Rules in `plan-board.css`; no token changes. |
| 2026-12-17 | [LAUNCH-03](user-stories.md#launch-03): **Review dates** reuses the proposed-dates controls behind a **Change proposed dates** `.proposal-link`, and its **Single day / evening** checkbox uses the existing `.single-day-checkbox` instead of an unstyled box above its label. No new rules or tokens. |
| 2026-12-16 | [LAUNCH-03](user-stories.md#launch-03), M2 part 2: **Set for date decision** shows **How long? (optional)** as two `.chip`s (**One day or evening**, **Nights**, with an 88px number field) and **Which dates could work?** on the existing `.calendar-picker`. Proposed days use the range tint (`.in-range`); the first tap of a new range is `.selected`; a struck day keeps its cell with a 1px dashed `--hairline` border and a 2px `--danger` line through the number in `--ink-muted`. Under the calendar, each run is a row with a 3px `--accent` left rule and a **Remove** text action (DM Sans 700 14/20 `--accent`, 44px tall, no box). The board gains **Add adults and children** in the **Add a brief** pattern. Rules live in the scoped `proposed-dates.css` (every selector under `.proposed-dates`), loaded by the parity gate in both passes. No token changes; existing screens unchanged. |
| 2026-12-14 | [LAUNCH-02](user-stories.md#launch-02) · In Storm and Daylight the fixed-date Schedule column caps the desktop grid at seven 48px days. On small screens, date labels can wrap inside their buttons in both modes. Other calendar views keep their existing dimensions. |
| 2026-12-14 | CREW-01: with no name and no photo yet, the sign-up step's avatar (and Settings' smaller one) shows a wave gradient instead of a letter (Dot, December 14): four soft-edged crests in the lit waves' landscape tokens (`--landscape-ridge-front-3`, `-middle-2`, `-top-2`, `-back-2`) over `--paper`, both themes. No new tokens. |
| 2026-12-13 | LAUNCH-02: the schedule step's optional times sit behind **Add times**, in the Plan Board's **Add a brief** pattern (a 17px Lucide icon and DM Sans 700 14/20 accent text, 44px tall, no box). Open, they show four preset `.chip`s (label plus a sentence-case range) and two half-hour `<select>`s in the existing `.when-time-row`. Rules live in the scoped `time-range.css` (every selector under `.time-range`); the parity gate loads it in both passes, like the Plan Board's, and rejects any rule outside that root. No token changes. |
| 2026-12-13 | M2 part 1, the sign-up step as Dot redesigned it on December 13 (`src/ui/AccountProfileForm.tsx`, rules in `sign-in.css`): **What should we call you?** centred in Fraunces 300 32/40 with balanced wrapping, the one exception to the sign-in screens' DM Sans 500 heading (Dot's choice). A 96px avatar preview (`--radius-pill`, 1px `--hairline`, `--paper` fill in Storm and `--selection-tint` in Daylight, Fraunces 300 44px initial in `--ink`) with a 32px camera badge (Lucide `Camera`, `--bg` fill, `--control-border` ring) sits above **Add a photo (optional)** in `--ink` with **(optional)** in `--ink-soft`; the avatar and label are one button. Guidance under the field is 13/20 `--ink-soft`, left-aligned. Gold is only on the primary and the field's focus ring. **Remove photo** and **Use another account** are 44px-tall quiet text in `--ink-soft`. Settings' **Your account** keeps the 56px circle with text actions in `--accent`. No token changes; the parity-tested screens are unchanged. |
| 2026-12-12 | PRD v0.40, built from the mockup Dot approved on December 12: the log in or sign up screen becomes its own focused page at `/login?next=…` (`src/ui/SignIn.tsx`, `sign-in.css`): a 76px wordmark header (68px from 720px wide), one column at most 440px wide, one DM Sans 500 28/34 heading, labels over 48px fields at `--radius-sm`, a full-width primary, an **or** divider and **Continue with Google** outlined, and a box for the way back (`--paper` in Storm, `--selection-tint` in Daylight). The lit waves are now the `LitWaves` component (`src/ui/LitWaves.tsx`, `lit-waves.css`), at the foot of the screen with 40px of clear space above them always reserved. It replaces the M1 part 2 card under **Launch Venture** and in Settings. No token changes; the parity-tested screens are unchanged. |
| 2026-12-12 | [Plan Board](plan-board.md) · Added scoped board styling, inline details, Food choices and the shared and personal supply views. Documented the parity reference and coverage. |
| 2026-12-12 | M1 part 3: the import offer (**Bring your Ventures into your account?**) reuses `.card`, `.stack-sm`, `.banner` and the primary and ghost buttons. On Home it sits between the hero and the Venture lists with `--space-6` above it, and its list of Venture names is `.import-list` (`home-layout.css`); Settings shows the same card below **Your account**. No token changes; existing screens unchanged. |
| 2026-12-12 | CREW-07 / CREW-01, docs only: the Venture card’s waves become the reusable **lit waves** (§9), with the approved C Waves geometry, tokens, light, glow and drift written out so any future view can include them. Storm’s glow stays capped at 36%. No CSS or token change. |
| 2026-12-12 | CREW-01 / PRD v0.38, docs only: the invitation page shows the Venture card as live markup (taller, no wordmark, **[Planner] invited you to**, drifting waves under reduced-motion rules) under a page wordmark, with one text inset and a boxed name field at the card’s radius (§9). Built in M2/M3; no CSS yet. |
| 2026-12-12 | M1 part 2: the email-code sign-in card (**Log in or sign up**) reuses `.card`, `.field` and the primary and ghost buttons. In the wizard it sits below the actions in `.sign-in-slot`, with `--space-4` above it (`wizard.css`). No token changes; existing screens unchanged. |
| 2026-12-12 | D14, docs only: §3 records that the fonts are self-hosted before R1 (decided December 11) and marks the Google Fonts link as temporary until that change lands. No CSS, token or appearance change. |
| 2026-12-04 | CREW-07 / PRD v0.32: Venture card long content. Titles shrink, use at most two lines and drop to one line with “…” when the dates need the room (Dot, December 10), at most two date chips plus **+N more**, short-form dates. Checked by rendering long cases from `tokens.json`. Docs only; no token changes. |
| 2026-12-03 | CREW-07: Venture card review. Dot chose a faint glow on the Daylight title to match the approved mockup. Named the ridge token for each wave, made the glow the card's only text shadow with a 4.5:1 check at its strongest, and had the image renderer read `tokens.json`. Docs only; no token changes. |
| 2026-12-03 | LAUNCH-01 / BUDGET-01 / D12, docs only: reconcile screen button and Venture status tables with canonical tokens and CSS; distinguish legacy examples and print compatibility; enumerate parity coverage and actual-font limitations before email design. No appearance, test or product behavior changes. |
| 2026-12-03 | CREW-07 / LAUNCH-06: Dot chose the Venture card art for link previews (M3): layered waves in the landscape ridge tokens, lit by the title and dates with the sun tokens, no sun, no shape touching text, and locked dates only slightly larger than the proposed date chips. Docs only; nothing built and no token changes. |
| 2026-12-02 | LAUNCH-01 / D12: PR #58 production parity: compiled baseline confirmed header blur 8px and phone navigation blur 10px. Founder approved preserving both; consolidate each into its owning component rule, remove conflicting resets, and retain strict equality. |
| 2026-12-02 | LAUNCH-01 / D12: PR #58 parity correction: remove obsolete header and mobile navigation blur declarations, build the deployed baseline using the original Vite pipeline, and retain strict computed-style comparisons. No intended visual change. |
| 2026-12-02 | LAUNCH-01 / D12: architecture candidate: canonical token map and generated Auto CSS, ordered modules, conservative cascade deduplication, shared Venture card and schedule selector, dev-only showcase, CI guard and visual parity gate. No intended visual or product change. |
| 2026-12-02 | LAUNCH-01 / D12: founder-approved Meadow, shared compact Fraunces 14/300 cards, semantic planning amber, static 2px Horizon Edge and budget paint semantics. Storm gold and shared artwork geometry retained. Architectural consolidation follows separately. |
| 2026-12-02 | LAUNCH-01 / D12: home landscape moved to a reusable inline SVG with per-instance IDs and theme-inherited gradient colors. Original appearance, geometry and responsive placement retained; no palette redesign. |
| 2026-11-26 | Docs only: "candidate range" now reads "proposed dates" (D5). The availability calendar's styles arrive with its M2 build. No UI change. |
| 2026-11-23 | **Time zone** select in Set the Scene's optional details and in Venture settings, using the existing field and `.stack-sm` spacing. No new tokens or CSS. |
| 2026-11-22 | Storm is the first-visit default. Choosing Auto saves the device-following preference. The sync indicator stays steady with reduced motion. |
| 2026-11-21 | Budget pill (`.budget-pill`) under the Venture title shows the target as entered or **+Set budget**, and opens the new Budget view; the budget target controls moved there from Venture settings. Borders use `--accent`, not `--accent-vivid`, so the dashed outline stays visible on Daylight cream. First rule guarded by `prefers-reduced-motion`. |
| 2026-11-21 | Venture settings: budget basis toggle (Total / Per person) reuses `.segmented`; the per-person field hint shows the group total. Budget panel shows the per-person amount next to the total. No new tokens. |
| 2026-11-21 | Doc brought in line with the code. Rebuilt the theme table from `theme.css` and removed tokens that were never implemented: `--surface-300/400/500`, `--ink-faint`, `--warm`, `--sky`, `--sea`, `--coral`, `--border`, `--shadow-sm/md/lg`, `--glow-accent`. Type scale, spacing, radius, shadows and components are now measured. Header and hero section rewritten. Reduced-motion gap recorded. |
| 2026-11-19 | Budget step polish: flat Skip link, outlined ghost Back button, helper spacing |
| 2026-11-19 | Hero title Fraunces 300; hero subtitle `--ink-soft` |
| 2026-11-19 | Featured and upcoming Venture cards use the sandbox card (`--surface-200`, `--line` border, 10px radius). On hover the prism glow eases in over 0.56s through matching eight-layer shadow lists. All Venture cards get the hover lift. |
| 2026-11-19 | Header reworked into one 68px row. Landscape art moved into the home hero card. Save status moved beside the Venture title. Nav set at 13px / 500 with 6px 14px padding. |
| 2026-11-19 | Wordmark: 600 weight, 20px, 0.08em tracking, V in `--accent` |
| 2026-11-19 | Storm `--accent`, `--accent-vivid`, `--sunlit` and `--focus-ring` changed from chartreuse `#f4ec2a` to gold `#dfb84b`. `--flare` `#f0d882`, `--thicket` `#387476`, `--line` 10% ink. `--ink-soft` set to 75% ink, raised from 55% for contrast. |
| 2026-11-17 | Storm chartreuse accents updated to `#f4ec2a` |
| 2026-11-16 | Storm/Daylight tokens derived from UI prototype screenshots |
| 2026-11-16 | Added `--accent-vivid` token: Storm `#c0df30`, Daylight `#bad32f` (graphic-only) |
| 2026-11-16 | Storm `--accent` updated to `#c0df30`; `--sunlit` to `#dcf020`; `--focus-ring` to `#c0df30` |
| 2026-11-16 | Daylight `--focus-ring` updated to `#bad32f` (vivid lime, per prototype) |
| 2026-11-16 | Storm `--surface-200` corrected to `#252c3d` (elevated surfaces lighter than body) |
| 2026-11-16 | New components: `.icon-controls-pill`, `.brief-block`, `.brief-card`, `.btn-cta-landscape` |
| 2026-11-16 | Added `cruise` (Ship) icon; `OrivoirIcon` alias exported |
| 2026-11-16 | Switched icon system to Lucide React; custom SVGs removed |
| 2026-11-16 | Icon.tsx rewritten to map 36 ORIVOIR names → Lucide components |
| 2026-11-16 | Initial WILDSTROM spec written and committed to repo |
| 2026-11-15 | Font stack updated: Fraunces 600+900 / DM Sans / DM Mono |
| 2026-11-15 | Wordmark weight updated to 900; serif override clarified |
| 2026-11-14 | Clover & Rye renamed WILDSTROM; Storm/Daylight themes set |
