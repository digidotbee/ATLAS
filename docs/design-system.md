# WILDSTROM Design System
### Source of Truth — ORIVOIR Adventure Planner

> **How this document and the code relate.** `src/wildstrom/tokens.json` is the canonical token source; `tokens.generated.css` is generated and must not be hand edited. `src/theme.css` is the ordered CSS entry point. Component rules live in the imported WILDSTROM modules. This document describes them and explains how to use them. Every UI change updates its source module, canonical tokens if affected, and this document in the same pull request and adds a line to the change log (§13). The original measurements date to November 21, 2026. The screen button, Venture card and semantic-state tables were reconciled against the current CSS and canonical tokens on December 3, 2026; this source review does not constitute a new browser measurement or actual-font visual sign-off.

---

## Plan Board hierarchy

Lead with Venture title and time commitment. Place the date or proposed dates beneath the duration. Use a single primary action for the current person and decision. Present comparable proposals together and place plan-specific durations on their cards. Reserve travel details for plans that use them. [Planning together](user-stories.md#planning-together).

The [Plan Board](plan-board.md) uses a single column. The **Plan Board** label and the actions menu sit above the cover. The cover is the Venture card the Crew receives (§9), with **Invite your Crew** and **Edit Venture** at its top; under the card the same cover holds what the card doesn't show (the optional place, spots and headcount, the time left to opt in) and the other setup actions: budget, **Review dates**, **Add adults and children** and **Add a brief** (PRD v0.47–v0.49). Budget, **Edit Venture** and, while dates are open, **Review dates** stay close to this summary. Editing replaces the summary in place. Use the actions menu for **Print one-sheet**.

- **+ Add to the Venture** opens inline. Show category names beside icons. **Food** includes **Potluck**, **Cook together**, **Order in** and **Eat out**. Reserve **Stay** for overnight plans. **What to bring** opens a single list across days.
- When the answer is empty, lead with **Ask Collaborators for ideas**. Once filled, lead with **Lock it in** and keep **Share as an idea** available. Use **Locked in** and **Open for ideas** as text labels. Preserve the answer when a Food prompt changes.
- **What to bring** separates **Shared gear** from **Bring your own** and switches between **All gear** and **My list**. Show quantities and **Covered** in text. Preserve keyboard focus when an action disappears. Keep the Planner-only preview notice visible until shared access exists.
- Keep the controls usable above the phone navigation at 320px. Test long names, wrapped buttons, visible focus and reduced motion in Storm and Daylight. Board component rules live under `.plan-board` in `src/wildstrom/plan-board.css`, after `planning.css` in the manifest.

## 1. Brand Identity

**Product name:** ORIVOIR
**Brand mark:** "ORI**V**OIR", with the V in the accent color
**Tagline:** ADVENTURE PLANNER
**Design system name:** WILDSTROM

ORIVOIR is a collaborative planning app for shared Ventures of any scale, from an evening out to a trip abroad. The visual language is editorial, nature-informed and calm. It avoids corporate dashboard aesthetics in favor of a magazine-meets-field-journal quality.

---

## 2. Themes

WILDSTROM ships two switchable themes that share token names. Daylight's creative direction is Meadow: luminous cotton surfaces, spring greens and buttercup sunlight. Storm retains its established navy and gold. Both share compact Venture cards, original SVG geometry and editorial/functional typography. Storm (dark) is the default. Daylight (light) applies when the person picks it in Settings, or when Settings is on Auto and the device prefers light.

| Token            | Storm                     | Daylight                  | Use |
|------------------|---------------------------|---------------------------|-----|
| `--surface-100`  | `#1d222f`                 | `#F1F6E9`                 | Page background |
| `--surface-200`  | `#252c3d`                 | `#FFFFFA`                 | Cards and raised surfaces (lighter than the page in both themes) |
| `--ink`          | `#f7faee`                 | `#1D222F`                 | Primary text |
| `--ink-soft`     | `rgba(247,250,238,.75)`   | `#476052`                 | Secondary text: card dates, hero subtitle |
| `--ink-muted`    | `--ink-soft` at 68%       | `#476052`       | Labels, hints, eyebrows |
| `--accent`       | `#dfb84b` (gold)          | `#315F45` (clover)         | Text-safe accent: links, nav, the V in the wordmark |
| `--accent-vivid` | `#dfb84b`                 | `#315F45`                 | **Graphic accent only:** borders, fills, checkboxes, indicators |
| `--sunlit`       | `#dfb84b`                 | `#F4C449`            | Highlights; legacy Booked chip outside Venture cards |
| `--flare`        | `#f0d882`                 | inherits Storm            | Etched-text highlight |
| `--thicket`      | `#387476`                 | inherits Storm            | Verified prices in budget bars |
| `--thistle`      | `#bcb4d1`                 | inherits Storm            | Good-fit tags, cushion in budget bars |
| `--estimate`     | `#e8b84a`                 | `#805916`                 | Estimated prices |
| `--danger`       | `#ff6b5e`                 | `#9D382D`                 | Errors, over budget |
| `--line`         | `rgba(247,250,238,.1)`    | `#D8E5CF`                 | Borders |
| `--hairline`     | `--ink-soft` at 14%       | same as `--line`          | Dividers |
| `--focus-ring`   | `#dfb84b`                 | `#315F45`                 | Focus outline |
| `--on-accent`    | `#272c35`                 | `#FFFFFA`                 | Text on accent fills |
| `--ink-light`    | `#f7faee`                 | inherits Storm            | Fixed light text over photos and the thicket band |

`--primary-action` separates primary button fill from the text-safe accent: Storm gold `#DFB84B`, Meadow buttercup `#F4C449`. `--on-primary-action` is dark ink. The existing hero aliases resolve to clover and buttercup in Meadow. The screen-only component rules preserve the approved PR #57 appearance; non-screen compatibility preserves print.

> **Accent roles:** Storm retains gold. Meadow uses clover for links, selections and focus; buttercup is reserved for primary actions. Use `--on-accent` on accent fills and `--on-primary-action` on primary buttons. Meadow's `--control-border` (`#708775`) distinguishes field boundaries from decorative card borders.

Legacy compatibility names (`--bg`, `--paper`, `--teal`, `--verified`, `--estimated` and others) are mapped onto these tokens in the shared token map. Don't use them in new code.

**Applying a theme:** set `data-theme="storm"` or `data-theme="daylight"` on `<html>`. Use `data-theme="auto"` to follow `prefers-color-scheme`. A missing preference uses Storm. The choice is saved per device in `localStorage` under `atlas:theme`.

---

## 3. Typography

### Font Stack

| Token        | Family                           | Weights loaded |
|--------------|----------------------------------|----------------|
| `--serif`    | Fraunces, Georgia, serif         | 300, 300 italic, 600, 900 |
| `--sans`     | DM Sans, system-ui, sans-serif   | 400, 500, 700  |
| `--mono`     | DM Mono, ui-monospace, monospace | 400            |
| `--wordmark` | Fraunces, Georgia, serif         | 600 in use     |

**Self-hosted before R1 (D14, decided December 11, 2026).** The three families are open-licensed (SIL Open Font License 1.1) and will ship as font files with the app, so the privacy policy names no font provider. That change is Lane 2's and isn't built yet: until it lands, `index.html` and `/wildstrom.html` still load the fonts from Google Fonts with the link below. Don't add Google Fonts to anything new, and remove this link when the self-hosted files replace it. The PR that self-hosts them checks each license file and the parity baseline.

Current, temporary Google Fonts link (in `index.html`):
```html
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,600;0,9..144,900;1,9..144,300&family=DM+Sans:wght@400;500;700&family=DM+Mono:wght@400&display=swap" rel="stylesheet" />
```

### Type Scale (screen rules; original measurements in Storm at 1280px)

| Role                    | Size / line | Weight | Family   | Notes | Selector |
|-------------------------|-------------|--------|----------|-------|----------|
| Wordmark                | 20 / 20     | 600    | Fraunces | 0.08em tracking, V in `--accent` | `.logo-word`, `.logo-v` |
| Wordmark subline        | 10 / 10     | 700    | DM Sans  | 0.32em tracking, uppercase | `.logo-sub` |
| Header nav              | 13 / 24     | 500    | DM Sans  | `--accent` | `.app-nav a` |
| Hero title              | 36 / 42     | 300    | Fraunces | Responsive down to 26px | `.hero-title` |
| Hero subtitle           | 14 / 22     | 400    | DM Sans  | `--ink-soft` | `.hero-subtitle` |
| Venture title           | 32 / 38     | 600    | Fraunces |  | `.trip-header h1` |
| Venture card title      | 14 / 20     | 300    | Fraunces | Both themes, including Next Venture | `.trip-row h3` |
| Wizard step title       | 28 / 34     | 700    | DM Sans  |  | `.wizard h1` |
| H2                      | 16 / 24     | 500    | DM Sans  | Functional heading | `h2` |
| H3                      | 14 / 20     | 500    | DM Sans  | Functional subheading | `h3` |
| Body                    | 14 / 22     | 400    | DM Sans  | Shared base; component exceptions remain | `body` |
| Small                   | 13 / 20     | 400    | DM Sans  | Generic helper text | `.small`, `.field-hint` |
| Venture card metadata   | 12 / 18     | 400    | DM Sans  | Screen-specific date text | `.trip-row-when` |
| Field label             | 13 / 16     | 700    | DM Sans  | 0.04em tracking | `.field-label` |
| Eyebrow / section label | 13 / 16     | 700    | DM Sans  | 0.08em tracking, uppercase | `.eyebrow`, `.section-label` |
| Generic chip            | 13 / 16     | 700    | DM Sans  | 0.04em tracking, uppercase; component overrides apply | `.chip` |
| Venture status chip     | 12 / 18     | 500    | DM Sans  | Sentence case, no tracking or text shadow | `.trip-row .chip` |
| Standard button         | 14 / 20     | 500    | DM Sans  | Screen rule, including `.btn.btn-lg` | `.btn`, `.btn-primary`, `.btn-choose` |
| Footer line             | 10 / 14     | 400    | DM Sans  |  | `.app-footer p` |
| Printed sheet title     | 22pt        | —      | —        | print only | `.sheet h1` |

**Rule:** functional section headings and subheadings use DM Sans 500; larger page and Venture-detail headings retain existing component rules. Fraunces is reserved for editorial moments: the wordmark, the hero title, Venture titles and Venture card titles. The shared heading rule near the end of `primitives.css` sets `h1`–`h3` and `legend` in DM Sans 700; `.trip-header h1`, `.trip-row h3` and `.sheet h1` switch to Fraunces, and component rules in later modules still adjust sizes. Measure in the browser before changing heading styles.

---

## 4. Spacing & Layout

Spacing tokens: `--space-1` 4px, `--space-2` 8px, `--space-4` 16px, `--space-6` 24px. Many rules still use literal pixel values. Prefer the tokens in new code.

| Layout           | Value |
|------------------|-------|
| Page max width   | 1280px (Home, Ventures, Venture workspace) |
| Narrow page      | 780px (wizard and other `.page.narrow` screens) |
| Schedule, Set a date | Up to 390px of content, centered between 16px gutters. Opening or closing **Add times** keeps the calendar the same size. |
| Page padding     | 40px left and right at desktop widths |
| Header           | One 68px row (see §9) |
| Card padding     | 24px (`.card`) |

---

## 5. Border Radius

| Token           | Value | Use |
|-----------------|-------|-----|
| `--radius-xs`   | 2px   | Crisp data elements |
| `--radius-sm`   | 6px   | Inputs, fields, standard buttons |
| `--radius-md`   | 10px  | Cards, Venture cards, the hero card, the wizard's primary button |
| `--radius-pill` | 999px | Chips, nav links, progress dots, step numbers |

`--radius` is an alias for `--radius-md`.

---

## 6. Shadow Tokens

Exact values for both themes are in `src/wildstrom/tokens.json`.

| Token                     | What it does | Where it's used |
|---------------------------|--------------|-----------------|
| `--shadow-etch`           | Etched text shadow | Headings and step titles |
| `--shadow-glint`          | Fine top and bottom highlight | Links, eyebrows, active nav, ghost buttons, estimate badges |
| `--shadow-sunlit`         | Raised, lit accent | Primary and Choose buttons, `.btn-sunlit` |
| `--shadow-prism`          | Storm glow / Meadow natural shadow | Legacy treatment; no longer used by Venture cards |
| `--button-shadow-raised`  | Soft raised button | Neumorphic controls at rest |
| `--button-shadow-pressed` | Inset with a 1.5px stroke | Pressed and selected toggles |

`--shadow` is `none` on purpose, because data surfaces stay flat. Venture cards use restrained `--venture-card-shadow` and a simple border hover in both themes. Meadow disables etched/glint text shadows.

---

## 7. Icon System

### Library

WILDSTROM uses **[Lucide React](https://lucide.dev)** (MIT license) as its icon foundation.  
No custom SVG files. No generator script. Import and render directly.

- **Package:** `lucide-react`
- **React component:** `src/ui/Icon.tsx`
- **Icon count:** 37 ORIVOIR semantic names → 37 Lucide components (all verified 24×24)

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

### Icon Tile (gradient container)

> **Not built yet.** `.icon-tile` is not defined in the imported WILDSTROM modules. The CSS below is the proposed design. It references `--radius-lg`, which doesn't exist, so use `--radius-md` when implementing it, and move the gradients into theme tokens.

```css
.icon-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radius-lg);  /* 16px */
  /* gradient is set per variant below */
}

/* Storm theme gradient variants */
[data-theme="storm"] .icon-tile--accent {
  background: var(--accent-vivid);
  color: #1d222f;
}
[data-theme="storm"] .icon-tile--sky {
  background: linear-gradient(135deg, #5ec4f0 0%, #2dd4bf 100%);
  color: #1d222f;
}
[data-theme="storm"] .icon-tile--warm {
  background: linear-gradient(135deg, #f5a623 0%, #f27059 100%);
  color: #1d222f;
}
[data-theme="storm"] .icon-tile--muted {
  background: linear-gradient(135deg, #2f3850 0%, #3a4561 100%);
  color: #9ba8bb;
}

/* Daylight theme gradient variants */
[data-theme="daylight"] .icon-tile--accent {
  background: linear-gradient(135deg, #d4c842 0%, #b89c00 100%);
  color: #262b33;
}
[data-theme="daylight"] .icon-tile--sky {
  background: linear-gradient(135deg, #1a7fa8 0%, #0d7a6e 100%);
  color: #f5f4ec;
}
[data-theme="daylight"] .icon-tile--warm {
  background: linear-gradient(135deg, #c47d00 0%, #b53d26 100%);
  color: #f5f4ec;
}
[data-theme="daylight"] .icon-tile--muted {
  background: linear-gradient(135deg, #dedad0 0%, #cdc8b8 100%);
  color: #6b6878;
}
```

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
| beach         | Activity    | `Palmtree`         | Better ORIVOIR vibe than Umbrella|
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

## 8. Component Patterns

### Buttons, cards, chips and fields (screen)

These are screen summaries, not email-client rendering guarantees. `screen-components.css` supplies the final shared button typography, primary-action colors and Venture card overrides. Earlier modules retain generic and non-screen compatibility rules; their declarations alone do not describe the final screen appearance. Component-specific selectors and responsive rules still apply.

| Element        | Radius | Padding            | Type                      | Notes |
|----------------|--------|--------------------|---------------------------|-------|
| `.btn`         | 6px    | 10px 20px          | DM Sans 500, 14 / 20      | Ink text at rest; component variants override color; raised button shadow |
| `.btn-primary`, `.btn-choose` | 6px (10px for `.wizard-next`) | 10px 20px | DM Sans 500, 14 / 20 | `--primary-action` fill and `--on-primary-action` text; hover/pressed use their primary tokens. Shared raised shadow; wizard has its own pressed rule. |
| `.btn.btn-lg`  | 6px    | 14px 24px          | DM Sans 500, 14 / 20      | Home **Start a Venture**; hero padding becomes 9px 16px at its mobile breakpoint |
| `.btn.btn-ghost` | 6px  | 10px 20px          | DM Sans 500, 14 / 20      | Transparent, accent text; component overrides apply |
| `.card`        | 10px   | 24px               | —                         | `--surface-200` |
| `.trip-row`    | 8px    | 10px 12px; phone 10px 8px 10px 12px | Title: Fraunces 300, 14 / 20 | Compact Venture card; phone breakpoint 640px |
| `input`        | 6px    | 10px 14px          | DM Sans 400, 15 / 24      | `.input-lg`: 20px text, 14px 16px padding |
| `.chip`        | 999px  | 4px 12px           | DM Sans 700, 13 / 16, uppercase | Generic chip; status classes outside Venture cards retain 12px and 3px 10px compatibility styling |
| `.trip-row .chip` | 999px | 1px 8px           | DM Sans 500, 12 / 18, sentence case | Transparent 1px border; semantic background/text pairs below |
| `.budget-pill` | 999px  | 4px 12px           | DM Sans 700, 13px         | Budget target under the Venture title (BUDGET-01): `--surface-200` with a `--line` border; hover and active use `--accent`. `.unset` (**+Set budget**) is transparent with a dashed `--accent` border and accent text. Transitions only under `prefers-reduced-motion: no-preference`. |

### Status Colors

| State | Treatment |
|-------|-----------|
| Estimated price | `.badge-estimated`: accent text and border on a transparent background. `--budget-estimated-fill` in screen budget bars (amber in both themes); `--estimate` is the theme-specific estimate text color. |
| Verified price | `.badge-verified`: accent fill with `--on-accent` text. `--budget-verified-fill` (resolves to `--thicket`) in screen budget bars. |
| Good fit | `.tag-good`: `--thistle` fill with dark text |
| Venture status chips | On `.trip-row`, use the dedicated pairs below. Earlier `.chip-*` fills in `home-layout.css` remain compatibility rules outside that screen context. |
| Error, over budget | `--danger` |

| Screen state | Background / text tokens | Storm background / text | Meadow background / text |
| --- | --- | --- | --- |
| Dates set | `--status-dates-bg` / `--status-dates-ink` | `#354B43` / `#C4DFC1` | `#E4F1DC` / `#315F45` |
| In planning | `--status-planning-bg` / `--status-planning-ink` | `#3B3B30` / `#F0D882` | `#FFF1CA` / `#805916` |
| Draft | `--status-draft-bg` / `--status-draft-ink` | `#363E50` / `#D4DBE5` | `#E8EDF3` / `#50647A` |
| Booked | `--status-booked-bg` / `--status-booked-ink` | `#3B3B30` / `#F0D882` | `#FFF1CA` / `#805916` |

The selected schedule method uses the In planning pair and an ink-colored border. It does not indicate a confirmed date. Booked and In planning share colors, so retain their explicit labels. Draft is a presentation state, not a third persisted Venture date phase.

### Icon Controls Pill

Header pill container for theme-toggle, settings, and icon actions. Pairs with `.icon-controls-pill button` for individual actions.

```css
.icon-controls-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: color-mix(in srgb, var(--surface-200) 90%, transparent);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-pill);
  padding: 4px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
```

```tsx
<div className="icon-controls-pill">
  <button aria-label="Toggle theme"><Icon name="settings" size={18} /></button>
  <button aria-label="Open filters"><Icon name="filters" size={18} /></button>
</div>
```

### Brief Block

Editorial left-accent callout — used for AI research status, planning notes, or important contextual information. Accent bar uses `--accent-vivid`.

```css
.brief-block {
  border-left: 3px solid var(--accent-vivid);
  padding: 2px 0 2px 16px;
}
.brief-block strong {
  display: block;
  font: 700 15px/22px var(--sans);
  color: var(--ink);
  margin-bottom: 4px;
}
.brief-block p {
  margin: 0;
  font-size: 14px;
  line-height: 21px;
  color: var(--ink-soft);
}
```

```tsx
<div className="brief-block">
  <strong>Research note</strong>
  <p>Flight prices to Tokyo are typically lowest 6–8 weeks out. Consider booking before mid-April.</p>
</div>
```

### Brief Card

AI research brief display — card with monospaced body text and a landscape-gradient icon badge. Used when surfacing structured research output.

```css
.brief-card {
  background: var(--surface-200);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  padding: 16px 20px;
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.brief-card-body {
  flex: 1;
  font: 400 13px/20px var(--mono);
  color: var(--ink-soft);
  margin: 0;
}
.brief-card-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  /* Landscape palette gradient — matches CTA button and hero SVG */
  background: linear-gradient(135deg, #f5a623 0%, #f27059 60%, #2dd4bf 100%);
  color: #fff;
  box-shadow: var(--shadow);
}
```

```tsx
<div className="brief-card">
  <div className="brief-card-icon">
    <Icon name="explore" size={22} />
  </div>
  <p className="brief-card-body">
    Kyoto in October offers ideal weather (18–24°C), autumn foliage beginning in
    late October, and reduced summer crowds. UNESCO sites: Kinkaku-ji, Fushimi Inari,
    Ryoan-ji. Recommend 3–4 nights minimum.
  </p>
</div>
```

### CTA Landscape Button (legacy compatibility example)

This retained `.btn-cta-landscape` example describes the older decorative gradient in `editorial-controls.css`. It is not the current primary-button recipe and must not become the email action style. Current primary buttons use the semantic pair documented above; no CSS is changed here.

```css
.btn-cta-landscape {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 16px 20px;
  border: 0;
  border-radius: var(--radius-md);
  font: 700 16px/1 var(--sans);
  color: var(--on-accent);
  cursor: pointer;
  position: relative;
  overflow: hidden;
  background: linear-gradient(
    to right,
    var(--accent-vivid) 0%,
    var(--accent-vivid) 35%,
    #d4a234 58%,
    #3ec4b0 80%,
    #3a7a9e 100%
  );
  box-shadow: var(--shadow-sunlit);
  text-shadow: none;
}
.btn-cta-landscape:hover {
  filter: brightness(1.06);
}
.btn-cta-landscape .arrow {
  flex: none;
  opacity: 0.9;
}
```

```tsx
<button className="btn-cta-landscape">
  <span>Start planning your adventure</span>
  <Icon name="adventure" size={20} className="arrow" />
</button>
```

> **Legacy gradient:** its first stop resolves to Storm gold or Meadow clover, followed by the hard-coded decorative stops shown above. Its `--on-accent` resolves to `#272c35` in Storm and `#FFFFFA` in screen Daylight. `#f0f9c6` belongs only to historical non-screen compatibility. These values do not establish contrast across this gradient; do not copy the example into email.

---

## 9. Header and Hero Art

- **Header:** one 68px row holding the wordmark, the centered nav (Home, Ventures, Planner) and flat utility icons (theme, profile, settings). There's no illustration in the header. On phones a bottom nav carries the same three destinations.
- **Hero:** the home hero card (`.hero-card`, 10px radius, 48px 40px padding) holds the inline `Landscape` component (`src/ui/Landscape.tsx`, `.hero-landscape`), so its gradient colors inherit WILDSTROM tokens without a separate image request. The original SVG remains an unchanged visual reference. Copy: "Good things **await.**" (with "await." in the accent), a subtitle, and **Start a Venture →**.
- **Landscape palette:** `--landscape-sun-core-*`, `--landscape-sun-bloom-*` and `--landscape-ridge-{back,top,middle,sage,front}-*` in `src/wildstrom/tokens.json` define the 28 decorative gradient-stop colors. Storm retains the original palette; Meadow overrides all 28 paint tokens in explicit Daylight and Auto light rules. Keep the original path geometry, gradient offsets, masks, glow and responsive placement shared. This artwork is decorative and hidden from assistive technology; do not use its paint tokens for text or status semantics.
- **Horizon Edge:** only the Next Venture card receives a static 2px top gradient. Storm: gold → thicket → card surface. Meadow: buttercup → spring growth → cotton. All card titles are Fraunces 14/20 weight 300. Compact status pills use sentence case and DM Sans 12/18 weight 500. Schedule method selection uses the same `--status-planning-bg` and `--status-planning-ink` tokens as In planning in both themes. It does not imply a confirmed date. Other controls retain their existing selection behavior. Card metadata uses DM Sans 12/18, menus have 44px targets. Budget meter semantics: verified teal, estimated amber, cushion thistle. Calculations are unchanged.
- **Lit waves (reusable, from the approved C Waves art, Dot, December 3, 2026):** WILDSTROM's wave art for any view that needs it, not only the Venture card. Five layered waves along the bottom of a surface, with no sun: the Venture’s title and dates are the light, and the crests nearest them catch it. Reuse this exact drawing; don't redraw it.
  - **Geometry**, in a 1200 × 628 frame (scale the whole SVG to other sizes): the waves have their own band, 170 high from y 458, drawn in a 1440 × 320 space stretched to the band. Each wave is a sine of cubic curves, `[baseline, amplitude, period]` back to front: `[78, -42, 720]`, `[130, 36, 720]`, `[180, -32, 1440]`, `[228, 28, 1440]`, `[272, -20, 1440]`, with control points at each sixth of the period. Paths run 2880 wide, two periods, so a drift loops without a seam. Back waves are shorter, front waves longer, as with distance.
  - **Colour**, back to front: Storm `--landscape-ridge-back-2`, `--landscape-ridge-top-2`, `--landscape-ridge-middle-2`, `--landscape-ridge-front-3`, `--landscape-ridge-front-5`; Daylight `--landscape-ridge-back-2`, `--landscape-ridge-back-4`, `--landscape-ridge-back-1`, `--landscape-ridge-top-1`, `--landscape-ridge-front-1`. Storm surfaces under the waves use `--surface-100`, Daylight `--surface-200`.
  - **The light the Venture casts:** its origin sits under the text (x 400, y 430 in the frame). A radial gradient of radius 640, squashed to 55% height, runs `--landscape-sun-core-1` at 95% opacity, `-core-2` at 60% (offset 0.3), `-core-3` at 20% (0.62) and `-core-4` at 0% (1). It paints each wave through a mask made of that wave at low strength (`#3a3a3a`) plus a white 2.5px non-scaling line along its crest, so the crests nearest the text catch the most light and it fades with distance. A pool of `--landscape-sun-bloom-1` (30%, 10% at 0.6, 0%) lies across the waves under the text (ellipse 600 × 70, centred 82 below the band's top).
  - **Text glow:** the glow is the only `text-shadow`, 2.2% of the frame's width: Storm's title and dates in `--landscape-sun-bloom-1` at no more than 36% (the mockup's 38% drops Storm's dates below 4.5:1); Daylight's title only, in `--landscape-sun-core-2` at 45%.
  - **Motion:** images are still. On a page each wave may drift: `transform` only, by exactly one 1440 cycle, at its own slow speed (64s, 52s reversed, 42s, 34s reversed, 28s), only inside `prefers-reduced-motion: no-preference`. The light and the text never move.
  - **Rules that travel with it:** no wave, glow or highlight crosses or touches text; long content never moves the waves; image renderers read every colour from `src/wildstrom/tokens.json`. The reference drawing is the **LitWaves** component in the published WILDSTROM design system.
  - **In the app:** `src/ui/LitWaves.tsx` draws them as live markup, with colors, light and drift in `src/wildstrom/lit-waves.css` (Storm by default, Daylight in explicit Daylight and Auto light). The SVG stretches to its box (`preserveAspectRatio="none"`), so the box sets the proportions: the log in screen keeps them on phones (576 × 128, centred and cropped at the sides) and stretches the band across wider screens (172 high). First used on the log in or sign up screen (PRD v0.40).
- **The link-preview picture (PRD v0.54, [CREW-07](user-stories.md#crew-07)):** `previewCardSvg` draws only the title, centred, in Fraunces 300 as large as fits (one line while it stays at least 75% of 12.5% of the width, else up to two lines, down to 6%, then “…”), with its glow, over the same lit waves in a 198px band lit from the centre, 1200 × 628 on the card surface. No wordmark, chips, deadline or **FROM [NAME]**: words that small shrink below message text in a chat bubble, so who invited you and the deadline go in the chat's own line under the picture instead, and the dates in the preview's description. The title keeps 32px clear of the waves. The ground is the theme's surface (`--surface-100` in Storm, `--surface-200` in Daylight). The invite page's `theme-color` is the front wave (`--landscape-ridge-front-5` in Storm), a hint for the bar a chat draws under the preview (Dot, December 20); Messages may take that bar from the picture instead (unconfirmed).
- **Venture card art (the Plan Board cover and the invitation page, M3, [CREW-07](user-stories.md#crew-07)):** the lit waves above, along the bottom of the card, with no sun. The title and dates are the light: the wave crests nearest them catch a warm glow that fades with distance. In Storm the title and dates carry a soft glow of the same light; in Daylight only the title does, more faintly. Fill the five waves, back to front, from these tokens: Storm `--landscape-ridge-back-2`, `--landscape-ridge-top-2`, `--landscape-ridge-middle-2`, `--landscape-ridge-front-3`, `--landscape-ridge-front-5`; Daylight `--landscape-ridge-back-2`, `--landscape-ridge-back-4`, `--landscape-ridge-back-1`, `--landscape-ridge-top-1`, `--landscape-ridge-front-1`. Take the light from `--landscape-sun-core-*` and `--landscape-sun-bloom-*`, so Storm and Daylight (Meadow) each use their own palette with no new colors. The card is rendered as an image, where CSS variables don't apply, so its renderer reads these values from `src/wildstrom/tokens.json` and never copies hex values. The waves have their own area at the bottom of the card; no wave, glow or other shape crosses or touches text, even with the longest title and dates. The locked dates are only slightly larger than the proposed date chips (about 3.8% of the card’s width against 3.3%). A locked date has Lucide's `lock` before it (44 wide on the 1200 card, 18px on the invitation page), in the dates' own color on the card and `--accent` on the page, with clear space before the text; a fixed date has none. Long content never moves the waves: the title shrinks from 8.8% to no less than about 4.3% of the card’s width; it may use two lines, but stops at one line with “…” when the dates need the room: more than one proposed date range, or locked dates that cross a year; at most two proposed date chips show, the first two in the Planner’s order, with one **+N more** chip for the rest (one date chip and **+N more** when two don’t fit on a row); card dates use the short form. The glow is the card's only `text-shadow`; no drop shadows or filters. Text keeps its normal colors and must meet 4.5:1 against the card surface with the glow at its strongest: on Storm's dates (`#F0D882`) that holds only while the glow's opacity stays at 36% or less, so measure the rendered image. The card image is still. **On the invitation page** (PRD v0.38, [CREW-01](user-stories.md#crew-01)) the same card is drawn as live markup in the Planner’s theme: taller than the share image (about 1200 by 820) with the waves keeping their size at the bottom, no wordmark, **[Planner] invited you to** in the `.logo-sub` style as its first line, and its text inset matching the page’s single text inset. There the waves drift: each wave moves only `transform`, by exactly one wave cycle so the loop has no seam, at its own slow speed, only inside `prefers-reduced-motion: no-preference`; the glow and the text never animate. The page’s wordmark sits above the card in the visitor’s theme, and the name field below it uses the card’s corner radius.
- **Save status:** the sync badge sits under the Venture title, not in the header.
- `public/hero/hero-{wide,tall}.{jpg,webp}` and `scripts/grade-hero.py` belong to the earlier photo hero. The UI doesn't reference them.

---

## 10. Motion

Transitions should be functional and minimal. The first four rows are guidance; the card-hover row is measured from the code.

| Property     | Duration | Easing            |
|--------------|----------|-------------------|
| Color, bg    | 150ms    | `ease`            |
| Transform    | 200ms    | `cubic-bezier(.2,0,.2,1)` |
| Fade in/out  | 200ms    | `ease`            |
| Panel slide  | 280ms    | `cubic-bezier(.2,0,.2,1)` |
| Venture card hover (border) | 150ms | `ease`, only when reduced motion is not requested |

Do not animate layout (width, height, top, left) in the critical path. Use `transform` and `opacity` for all animated states.

---

## 11. Accessibility

- **Contrast:** text against its background must be at least 4.5:1 (WCAG AA). Measured values:
  - Storm accent on the page: 8.4:1, on cards: 7.4:1
  - Meadow clover is a text-safe accent on the page and card surfaces.
  - Meadow cotton on clover and deep ink on buttercup are text-safe pairings; Storm accent values remain unchanged.
  - Meadow uses clover focus and a stronger field border. Full-app contrast and keyboard review remain required.
- **Focus:** buttons and links use `outline: 2px solid var(--focus-ring); outline-offset: 2px` on `:focus-visible`. Menus and wizard answers use an accent tint or border instead.
- **Icons:** add `aria-hidden="true"` when decorative. Use `aria-label` or an `.sr-only` label when the icon carries meaning.
- **Form fields:** always associate a `<label>` with its input.
- **Motion:** The sync pulse and Budget pill transitions run only with `prefers-reduced-motion: no-preference`. The sync label and status dot remain visible with reduced motion. Wrap new non-essential animation in `@media (prefers-reduced-motion: no-preference)`, including the planned departure-screen clouds, and add the guard to existing transitions.

---

## 12. File Conventions

```
src/
  ui/
    Icon.tsx        ← Icon component (wraps lucide-react)
    Landscape.tsx   ← Shared decorative SVG geometry; inherits theme paint tokens
    LitWaves.tsx    ← The lit waves (§9); colors and drift in wildstrom/lit-waves.css
    VentureCard.tsx ← Shared presentational Venture card
    ScheduleModeControl.tsx ← Shared planning selector
  theme.css         ← Single ordered CSS entry point
  wildstrom/
    tokens.json     ← Canonical values for Storm, Meadow and shared tokens
    tokens.generated.css ← Generated CSS, including native Auto and non-screen compatibility
    base.css, primitives.css, shell.css, home-layout.css, wizard.css, ...
  showcase/        ← Developer-only living component gallery
public/hero/
  orivoir-landscape.svg ← original landscape reference (not loaded by home)
docs/
  design-system.md  ← THIS FILE (describes the system; update with every UI change)
```

Icons are sourced from the `lucide-react` npm package. The original landscape SVG is an unchanged reference; the shared component owns its geometry.

---

### Architecture and agent guardrails

- Edit tokens in `src/wildstrom/tokens.json` only. Run `npm run sync:design`; CI runs `npm run check:design` to reject stale generated CSS, missing imports, new unknown variables or missing gradient colors. Explicit and Auto Daylight use the same canonical values.
- Add rules to the existing owning component module. Do not add release override blocks at the bottom of the entry point, and don't bring back a compatibility layer like the retired `layout-compat.css`. Keep the manifest order stable until parity tests demonstrate a safe reordering.
- Owners: the header frame, wordmark and header actions (`.app-header`, `.logo*`, `.header-actions`) live in `shell.css`; the base button recipe and its variants (`.btn`, `.btn-primary`, `.btn-ghost`, sizes, `:disabled`) in `primitives.css`. Two shared rules stay where they are because they cover more than buttons: the raised-control shadow in `editorial-controls.css` and the screen button type in `screen-components.css`. Moving a rule between modules can change which of two equal-specificity rules wins, so check computed styles before and after, not only the parity pages.
- The first migration removes declarations superseded in the same selector and media context, not uncertain fallbacks. Existing cross-selector compatibility rules and legacy aliases remain where removing them could affect approved visuals. New components must use semantic WILDSTROM names.
- `VentureCard` is a presentational component; its parent owns actions and storage. `ScheduleModeControl` is shared with the showcase. Keep Horizon Edge static and restricted to the Next Venture, and Fraunces card titles 14/20 weight 300.
- `npm run dev` then open `/wildstrom.html` to inspect production components with synthetic data and theme selection. This page is not included in the normal production build and never opens or writes user data.
- The old Daylight print-compatible token values are intentionally retained in `nonScreen`; do not use these for email. Email can consume the approved screen tokens through a future client-specific adapter without another palette source.
- Known historical debt: one undefined `--border` in the old header control compatibility rule; allowlisted for now because changing the fallback would alter appearance. Remove it only in a reviewed follow-up.
- Visual parity is a release gate: `npm run test:e2e` first builds the pinned deployed commit `700c320` in a temporary worktree using its locked dependencies. Compare production-compiled CSS against production-compiled CSS on the same DOM at 390px and 1280px in Storm, Daylight, and Auto, including print and planner routes. Assert the deployed header blur (8px) and phone navigation blur (10px); the desktop navigation has no blur. The shell and phone navigation each have one authoritative backdrop-filter declaration. Keep the independent header utility pill unchanged. Keep computed-style and geometry equality strict, review both screenshot sets, and do not merge on an unexplained difference. A direct Playwright invocation requires the compiled baseline (`npm run pretest:e2e`).

### What the parity gate verifies

[`e2e/wildstrom-parity.spec.mjs`](../e2e/wildstrom-parity.spec.mjs) compares current production-compiled CSS with the compiled `700c320` baseline on the same current React DOM. It runs at 390px and 1280px in Storm, Daylight, Auto light and Auto dark with reduced motion enabled.

On the board and inline editor, the reference pass loads the separately compiled, scoped [Plan Board CSS](../src/wildstrom/plan-board.css) alongside the compiled baseline. A separate test rejects rules outside `.plan-board`. Every pass also loads the separately compiled [time picker CSS](../src/wildstrom/time-range.css) (LAUNCH-02) and [proposed dates CSS](../src/wildstrom/proposed-dates.css) (LAUNCH-03), and separate tests reject their rules outside `.time-range` and `.proposed-dates`. For the two Schedule states, the reference also loads the independently compiled [approved Schedule dimensions](../e2e/fixtures/schedule-layout.css). That fixture fixes the 422px outer limit, 16px gutters and phone label wrapping without importing the application’s wizard rules. These checks detect cascade changes on the same DOM. They do not establish that the redesigned workspace looks like the old tabs. Verify the new interactions with [Plan Board scenarios](../e2e/plan-board.spec.ts).

| Covered route or state | Paired screenshots saved |
| --- | --- |
| Home | Yes |
| Home Venture action menu | No |
| All Ventures | No |
| Settings | No |
| Wizard: Set the Scene | No |
| Wizard: Schedule, initial state | Yes |
| Wizard: Schedule, Date Decision selected | No |
| Plan Board, Edit Venture, dates, budget and the old Explore and Itinerary links to the board | No |
| Print route with print media | Yes |

Separate [Schedule tests](../e2e/appearance.spec.ts) open and remove times for a December 13–18 range in Storm and Daylight at 320px, 390px and 1280px. They check the calendar size and selection and save a screenshot with times open. The narrowest case also checks the Date Decision labels.

All listed states receive strict computed-style and geometry comparisons, including selected pseudo-element properties. This is not pixel-diff testing of screenshots or a comparison of two independently rendered React versions. Google Fonts requests are deliberately blocked; actual-font appearance remains unconfirmed. Animation and transition properties and caret color are excluded. Profile and other unvisited states are not covered by this parity gate (the wizard's Crew and **Budget & Launch** screens were removed in M2 part 2). It does not verify email-client rendering. Screenshot upload runs on pull requests; a successful `main` deployment alone does not establish screenshot-artifact upload success.

## 13. Change Log

| Date       | Change |
|------------|--------|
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
