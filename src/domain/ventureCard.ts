/** Shared card API for the planner and Worker. Keep chat copy and image rendering independent. */
import { cardDate, type CardFields } from './card/fields';
import { cardLayout } from './card/layout';

export { cardDate, cardFieldsOf, runsInPlannerOrder, type CardTheme, type CardDateOrder, type CardFields } from './card/fields';
export { CARD_WIDTH, CARD_HEIGHT, PREVIEW_LIMITS, cardLayout, previewTitleLayout, type CardLayout } from './card/layout';
export { textWidth } from './card/typography';
export { previewBarColor, previewCardSvg, ventureCardSvg } from './card/svg';

/**
 * The chat's line under the preview picture (Dot, PRD v0.54), in the chat's own type, which grows
 * with the reader's text size: "Dot invited you to Blood on the Clocktower. Pick your dates by Sun,
 * Dec 20." It matches the invitation page's "[Planner] invited you to" (Dot chose it). For a fixed
 * or locked date it names the date and ends with the Planner's RSVP by: "Dot invited you to Cabin
 * weekend on Fri, Jan 22. RSVP by Sat, Dec 19." (Dot). With no Planner name it starts "You’re
 * invited to", as the page does.
 */
export function previewLine(f: CardFields): string {
  const title = f.title.trim() || 'a Venture';
  const first = f.planner.trim().split(/\s+/)[0];
  // A fixed or locked date says when, because chats such as Messages hide the description (Dot).
  const when = f.dated ? cardLayout(f).datesLine : null;
  const what = when ? `${title} on ${when}` : title;
  const ask = first ? `${first} invited you to ${what}.` : `You’re invited to ${what}.`;
  if (!f.deadline) return ask;
  const by = cardDate(f.deadline, f.dateOrder);
  return `${ask} ${f.dated ? 'RSVP' : 'Pick your dates'} by ${by}.`;
}

/** The dates in words, for the preview's description: chats such as WhatsApp show it under the line. */
export function previewDates(f: CardFields): string {
  const L = cardLayout(f);
  return L.datesLine ?? L.chips.join(', ');
}

/** What the card says, for screen readers and as the preview's alt text. */
export function cardDescription(f: CardFields): string {
  const L = cardLayout(f);
  const dates = L.datesLine ?? L.chips.join(', ');
  const parts = [f.planner.trim() ? `From ${f.planner.trim().split(/\s+/)[0]}` : '', f.title.trim(), dates, ...L.deadlineLines]
    .filter(Boolean);
  // Sentences that already end in punctuation, such as "Count you in?", take no extra period.
  return parts.reduce((out, part, i) => (i === 0 ? part : `${out}${/[.?!]$/.test(out) ? ' ' : '. '}${part}`), '');
}
