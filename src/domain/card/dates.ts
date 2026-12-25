// Apart from the card's fields, so the invitation page loads none of the planner's code for the slide.

export type CardDateOrder = 'month_first' | 'day_first';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function dayParts(day: string) {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, weekday };
}

/** "Wed, Dec 15" or "Wed, 15 Dec"; with the year when asked: "Wed, Dec 29, 2027" or "Wed, 29 Dec 2027". */
export function cardDate(day: string, order: CardDateOrder, withYear = false): string {
  const { y, m, d, weekday } = dayParts(day);
  const md = order === 'month_first' ? `${MONTHS[m - 1]} ${d}` : `${d} ${MONTHS[m - 1]}`;
  const year = withYear ? (order === 'month_first' ? `, ${y}` : ` ${y}`) : '';
  return `${WEEKDAYS[weekday]}, ${md}${year}`;
}

export function rangeText(range: { start: string; end: string }, order: CardDateOrder, withYear = false): string {
  return range.start === range.end
    ? cardDate(range.start, order, withYear)
    : `${cardDate(range.start, order, withYear)} – ${cardDate(range.end, order, withYear)}`;
}

export function crossesYear(range: { start: string; end: string }): boolean {
  return range.start.slice(0, 4) !== range.end.slice(0, 4);
}
