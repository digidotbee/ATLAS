import { useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { Reveal } from './Reveal';

/** As in the database (memberships_party_check). */
const PARTY_MAX = 20;

/**
 * **How many of you?** (CREW-06, DATE-04): one answer can cover everyone a responder brings. It is
 * only a number: no names, and nothing about who is a child. `room` is the most this answer can
 * cover, this person included, so the plus stops at the spots left. Most people answer for
 * themselves, so it waits behind a link (Dot, December 29, 2026), which names the number once
 * there's more than one.
 */
export function PartySize({ value, room, planner, dates, answered, unsaved, disabled, onChange }: {
  value: number; room: number; planner: string; dates: boolean; answered?: boolean; unsaved?: boolean; disabled?: boolean; onChange: (n: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const capped = value >= room;
  // Once they've answered, a new number waits for the button under it, like a changed calendar day.
  const hint = unsaved && value <= room ? 'Answer again to save it.'
    : value > room ? `Only ${room} ${room === 1 ? 'spot is' : 'spots are'} left. ${planner} can add more.`
    : value === PARTY_MAX ? `One answer covers up to ${PARTY_MAX}.`
    : capped && value > 1 ? `That’s every spot left. ${planner} can add more.`
    : capped ? `${answered ? 'Every spot is filled' : 'Only one spot is left'}. ${planner} can add more.`
    : value > 1 && dates ? `Pick days all ${value} can make.`
    : 'Count kids too.';
  // The line above a saved answer already says "Linda + 2".
  const link = answered && !unsaved && value > 1 ? 'Change how many' : value > 1 ? `${value} of you` : 'Bringing anyone?';
  return (
    <div className="party-option">
      <button type="button" className="reveal-link" aria-expanded={open} aria-controls="party-size" onClick={() => setOpen(!open)}>
        {link}<ChevronDown size={18} aria-hidden="true" />
      </button>
      <Reveal id="party-size" open={open}>
        <div className="party" role="group" aria-labelledby="party-label" aria-describedby="party-hint">
          <div className="party-words">
            <span id="party-label" className="party-label">How many of you?</span>
            <span id="party-hint" className="signin-hint" role="status">{hint}</span>
          </div>
          <div className="party-steps">
            <button type="button" aria-label="One fewer" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}><Minus size={20} aria-hidden="true" /></button>
            <output aria-label={`${value} ${value === 1 ? 'person' : 'people'}`}>{value}</output>
            <button type="button" aria-label="One more" disabled={disabled || capped} onClick={() => onChange(value + 1)}><Plus size={20} aria-hidden="true" /></button>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
