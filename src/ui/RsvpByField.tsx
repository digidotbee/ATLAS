import { shortDate, type RsvpByChoice } from '../domain/share';
import { Field } from './common';

/**
 * **RSVP by** under CREW-08's rules, wherever the Planner sets it: **Lock this date**, **Change the
 * date**, **Change the RSVP date** and **Invite your Crew**. When the Venture starts too soon to pick a day, it says so.
 */
export function RsvpByField({ choice, day, onChange, hint = 'Seven days from today unless you change it, and no later than three days before the Venture starts.' }:
  { choice: RsvpByChoice; day: string; onChange: (day: string) => void; hint?: string }) {
  if (choice.atStart) return <p className="board-local">Your Crew can respond until {choice.timed ? 'it starts' : 'the end of the day'}, {shortDate(choice.suggested)}.</p>;
  return (
    <Field label="RSVP by" hint={hint}>
      <input type="date" value={day} min={choice.today} max={choice.latest} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
