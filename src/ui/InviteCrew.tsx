import { useState } from 'react';
import { Send } from 'lucide-react';
import { Field, NumberInput } from './common';
import type { TabProps } from './TripView';

/**
 * **Invite your Crew** at the top of the Plan Board (PRD v0.41, LAUNCH-04). The first time it asks
 * for **Max crew opt-ins**: how many people can join through the group link, separate from the
 * planning headcount. Sharing the link itself arrives with the invitation page (M2 part 4) and
 * the share menu (M3).
 */
export function InviteCrew({ trip, update }: TabProps) {
  const [expanded, setExpanded] = useState(false);
  const limit = trip.maxCrewOptIns;
  const set = (v: number | null) =>
    update(t => ({ ...t, maxCrewOptIns: v !== null && v >= 1 ? Math.round(v) : undefined }));
  return (
    <div className="board-brief board-invite">
      <button type="button" className="board-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Send size={17} aria-hidden />Invite your Crew
      </button>
      {!expanded && limit && <p className="board-local">Up to {limit} {limit === 1 ? 'person' : 'people'} can opt in.</p>}
      {expanded && <div className="stack-sm">
        <Field label="Max crew opt-ins" hint="How many people can join through your group link. Sharing it uses no spots.">
          <NumberInput value={limit ?? null} min={1} onChange={set} aria-label="Max crew opt-ins" />
        </Field>
      </div>}
    </div>
  );
}
