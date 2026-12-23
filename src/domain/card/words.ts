// Apart from the card's fields, so the invitation page loads none of the planner's code for it.

/** What a locked card says under its dates (DATE-03): "The date is set." or "The dates are set." */
export function setDateText(range: { start: string; end: string }): string {
  return range.start === range.end ? 'The date is set.' : 'The dates are set.';
}
