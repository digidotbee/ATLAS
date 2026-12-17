import { useState } from 'react';
import { Send } from 'lucide-react';
import { chosenDate } from '../domain/budget';
import { instantOf, ventureTimeZone } from '../domain/timeZone';
import { Field, NumberInput } from './common';
import { href } from './router';
import type { TabProps } from './TripView';

/**
 * **Invite your Crew** at the top of the Plan Board (PRD v0.41, LAUNCH-04). The first time it asks
 * for **Max crew opt-ins**: how many people can join through the group link, separate from the
 * planning headcount. Then **Copy invite** copies the message and the group link (Dot asked for it
 * in M2 part 4, ahead of M3's share menu and card).
 */
export function InviteCrew({ trip, update }: TabProps) {
  const [expanded, setExpanded] = useState(false);
  const limit = trip.maxCrewOptIns;
  const [copied, setCopied] = useState<string | null>(null);
  const open = !!trip.availability && !chosenDate(trip);
  const optInBy = trip.availability?.optInBy;
  const instant = optInBy?.includes('T') ? instantOf(optInBy, ventureTimeZone(trip)) : null;
  const by = instant === null ? '' : ` by ${new Date(instant).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`;
  const url = trip.groupToken ? `${window.location.origin}${href({ page: 'invite', token: trip.groupToken })}` : '';
  const message = `${trip.name}? Pick the dates that work for you${by}. ${url}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(null);
      setCopied('Invite copied. Paste it into your group chat.');
    } catch {
      setCopied(message);
    }
  }
  const set = (v: number | null) =>
    update(t => ({ ...t, maxCrewOptIns: v !== null && v >= 1 ? Math.round(v) : undefined }));
  return (
    <div className="board-brief board-invite">
      <button type="button" className="board-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Send size={17} aria-hidden />Invite your Crew
      </button>
      {!expanded && limit && <p className="board-local">Up to {limit} {limit === 1 ? 'person' : 'people'} can opt in.</p>}
      {limit && trip.groupToken && (
        <a className="board-link who-link" href={href({ page: 'trip', id: trip.id, tab: 'who' })}>
          Who
        </a>
      )}
      {expanded && <div className="stack-sm">
        <Field label="Max crew opt-ins" hint="How many people can join through your group link. Sharing it uses no spots.">
          <NumberInput value={limit ?? null} min={1} onChange={set} aria-label="Max crew opt-ins" />
        </Field>
        {limit && open && (trip.groupToken
          ? <button type="button" className="board-link" onClick={() => void copy()}>Copy invite</button>
          : <p className="board-local">Log in to share a group link.</p>)}
        {copied && <p className="board-local" role="status">{copied}</p>}
      </div>}
    </div>
  );
}
