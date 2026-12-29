/** Shared card API for the planner and Worker. Keep chat copy and image rendering independent. */
import { cardDate } from './card/dates';
import type { CardFields } from './card/fields';
import { cardLayout, deadlineWords } from './card/layout';

export { cardDate, type CardDateOrder } from './card/dates';
export { cardFieldsOf, runsInPlannerOrder, type CardFields } from './card/fields';
export { CARD_WIDTH, CARD_HEIGHT, cardLayout, type CardLayout, type SlideUse } from './card/layout';
export { textWidth } from './card/typography';
export { previewBarColor, ventureSlideSvg } from './card/svg';

/** Joins words with no-break spaces, so a chat never wraps inside a date or an RSVP by. */
const whole = (s: string) => s.replace(/ /g, '\u00a0');

/**
 * The chat's line under the preview picture, in the chat's own type, which grows with the
 * reader's text size. It says when and by when, in at most two short lines (Dot, PRD v0.58): the
 * chat already shows who sent the link and the picture shows the title, and the longer
 * "[Planner] invited you to [Title]…" (PRD v0.54) was cut off before its date on her phone. A
 * fixed or locked date: "Fri, Jan 22 – Sun, Jan 24. RSVP by Sat, Jan 16."; proposed dates: "Pick
 * your dates by Sat, Dec 26." Each date and the RSVP by stay whole; a range may break at its dash.
 * A cancelled Venture says so (CREW-13).
 * With neither a date nor a deadline it says who invited you to what, as the invitation page does.
 */
export function previewLine(f: CardFields): string {
  if (f.cancelled) return `${f.title.trim() || 'This Venture'} was cancelled.`;
  const when = f.dated ? cardLayout(f).datesLine : null;
  const by = f.deadline ? cardDate(f.deadline, f.dateOrder) : null;
  if (when) {
    const dates = when.split(' – ').map(whole).join(' – ');
    return by ? `${dates}. ${whole(`RSVP by ${by}.`)}` : `${dates}.`;
  }
  if (by) return `Pick your dates ${whole(`by ${by}.`)}`;
  const title = f.title.trim() || 'a Venture';
  const first = f.planner.trim().split(/\s+/)[0];
  return first ? `${first} invited you to ${title}.` : `You’re invited to ${title}.`;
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
  const parts = [f.planner.trim() ? `From ${f.planner.trim().split(/\s+/)[0]}` : '', f.title.trim(), f.cancelled ? 'Cancelled' : dates, ...deadlineWords(f)]
    .filter(Boolean);
  // Sentences that already end in punctuation, such as "The date is set.", take no extra period.
  return parts.reduce((out, part, i) => (i === 0 ? part : `${out}${/[.?!]$/.test(out) ? ' ' : '. '}${part}`), '');
}
