import { shortDate, type RsvpByChoice } from '../domain/share';
import { Field } from './common';

/**
 * **RSVP by** under CREW-08's rules, wherever the Planner sets it: **Lock this time**, **Change the
 * date** and **Invite your Crew**. When the Venture starts too soon to pick a day, it says so.
 */
export function RsvpByField({ choice, day, onChange }: { choice: RsvpByChoice; day: string; onChange: (day: string) => void }) {
  if (choice.atStart) return <p className="board-local">Your Crew can respond until it starts, {shortDate(choice.suggested)}.</p>;
  return (
    <Field label="RSVP by" hint="Seven days from today unless you change it, and no later than three days before the Venture starts.">
      <input type="date" value={day} min={choice.today} max={choice.latest} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
