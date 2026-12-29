import { useState } from 'react';
import { travelerCount } from '../domain/budget';
import { answerLabel, daysOfRuns, partyOf, peopleIn } from '../domain/crewAnswer';
import { awaitsShare, canLetBackIn, isLockedDate } from '../domain/dateChange';
import { hasHome } from '../domain/board';
import { proposedRuns } from '../domain/proposal';
import { Field, NumberInput } from './common';
import { HelpRequests } from './HelpRequests';
import { InviteCrew } from './InviteCrew';
import { LetCrewKnow } from './LetCrewKnow';
import { SpotRequests } from './SpotRequests';
import { Reveal } from './Reveal';
import type { TabProps } from './TripView';
import { useCrewRoster } from './useCrewRoster';

/**
 * **Who** (CREW-05, CREW-09): the people who opted in, each name beside their latest answer, with
 * members who logged in first and their account photo. Capacity reads **N of M spots filled**;
 * the Planner can raise **Max crew opt-ins** or **Remove from Crew**, which frees the spot and
 * revokes that member's private response access. ifcancan can't list people who got the link but
 * haven't answered. Whoever missed **RSVP by** is listed last as **Didn’t respond**, holds no spot,
 * and can be **Let back in** until the Venture starts (CREW-08). Whoever asked for a spot in a full
 * Venture leads the page, with **Make room** (`SpotRequests`). Once an option's place is marked
 * **Someone’s home**, each person not out has **Can see home addresses**, off until the Planner
 * approves them (BOARD-06). Whoever asked to help plan leads the page too (`HelpRequests`). Everyone
 * else who logged in has **Can add ideas**, so the Planner can pick them without being asked (CREW-03).
 */
export function WhoTab({ trip, update }: TabProps) {
  const roster = useCrewRoster(trip, 'who');
  const { inAccount, members, lapsed, asking, error, remove, letBackIn, setSeesHomes, setHelpsPlan } = roster;
  const [confirming, setConfirming] = useState<string | null>(null);
  const [letting, setLetting] = useState<string | null>(null);
  const limit = trip.maxCrewOptIns;
  const proposed = daysOfRuns(proposedRuns(trip.availability));
  const filled = peopleIn(members ?? []);
  // Attendance on a fixed or locked date counts apart from spots and availability (DATE-04).
  const going = peopleIn(members?.filter((m) => m.rsvp === 'in') ?? []);
  const out = peopleIn(members?.filter((m) => m.rsvp === 'out') ?? []);
  // After a lock, everyone who offered days is asked again, and those days stay in view (D6).
  const locked = isLockedDate(trip);
  const pending = filled - going - out;
  const canLet = canLetBackIn(trip);
  const headcount = travelerCount(trip);
  const homes = hasHome(trip);
  // Someone picked to help without asking has no way to know, because ifcancan sends nothing.
  const [picked, setPicked] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  // A spot held by Make room counts too, so lowering the limit can't take it from that person.
  const least = Math.max(1, filled + asking.requests.filter((r) => r.made).length);
  const setLimit = (v: number | null) =>
    update((t) => ({ ...t, maxCrewOptIns: v !== null && v >= least ? Math.round(v) : t.maxCrewOptIns }));

  return (
    <div className="stack who">
      <div className="intro who-counts">
        <h2>Who</h2>
        {inAccount && <p>{limit ? `${filled} of ${limit} spots filled` : `${filled} ${filled === 1 ? 'person has' : 'people have'} opted in`}</p>}
      </div>
      {!inAccount && <p className="muted">Log in to see who has answered.</p>}
      {inAccount && <>
        <SpotRequests roster={roster} onWho />
        <HelpRequests roster={roster} />
          {(going + out + lapsed.length > 0 || (locked && filled > 0)) && <p>{going} going · {out} can’t make it{locked && pending > 0 && ` · ${pending} yet to RSVP`}{lapsed.length > 0 && ` · ${lapsed.length} didn’t respond`}</p>}
        {awaitsShare(trip) && trip.unsharedChange?.kind !== 'locked' && <div className="card stack-sm"><LetCrewKnow trip={trip} update={update} /></div>}
        <InviteCrew trip={trip} update={update} onWho />
        {error && <p className="muted" role="alert">{error}</p>}
        {members === null && !error && <p className="muted" role="status">Loading your Crew…</p>}
        {members?.length === 0 && lapsed.length === 0 && <p className="muted">No one has answered yet. People appear here once they do, because ifcancan never sees who you sent the link to.</p>}
        {members && members.length + lapsed.length > 0 && (
          <ul className="who-list">
            {[...members, ...lapsed].map((m) => (
              <li key={m.id} className="who-row">
                <span className={`profile-avatar who-avatar${m.photoUrl ? ' has-photo' : ''}`} aria-hidden="true">
                  {m.photoUrl ? <img src={m.photoUrl} alt="" /> : m.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="who-answer">
                  <strong>{m.name}{partyOf(m) > 1 && ` + ${partyOf(m) - 1}`}{m.help === 'yes' && m.rsvp !== 'out' && <span className="helps"> · Helps plan</span>}</strong><span className="who-dot"> · </span><span className={m.lapsed ? undefined : m.rsvp === 'in' ? 'stamp stamp-in' : m.rsvp === 'out' ? 'stamp' : undefined}>{m.lapsed ? 'Didn’t respond' : m.rsvp === 'in' ? 'Going' : m.rsvp === 'out' ? 'Can’t make it'
                    : m.answered && !locked ? answerLabel(m.days, proposed) : 'No answer yet'}</span>
                  {!locked && m.outdated && <small className="who-offered">Hasn’t answered your new dates</small>}
                  {locked && m.answered && <small className="who-offered">While voting: {answerLabel(m.days, proposed)}</small>}
                </span>
                {m.lapsed ? canLet && (
                  <button type="button" className="btn btn-small" disabled={letting !== null} aria-label={`Let ${m.name} back in`}
                    onClick={() => { setLetting(m.id); void letBackIn(m).finally(() => setLetting(null)); }}>Let back in</button>
                ) : <>
                  {confirming !== m.id && <button type="button" className="btn btn-small btn-ghost who-remove" onClick={() => setConfirming(m.id)}>Remove from Crew</button>}
                  <Reveal open={confirming === m.id} lazy><span className="who-confirm" role="group" aria-label={`Remove ${m.name}?`}>
                    <span className="small">Remove {m.name} from the Crew? Their answer stops counting and their spot opens up.</span>
                    <button type="button" className="btn btn-small danger" onClick={() => { setConfirming(null); void remove(m.id); }}>Remove</button>
                    <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirming(null)}>Keep</button>
                  </span></Reveal>
                </>}
                {m.loggedIn && m.help !== 'asked' && !m.lapsed && m.rsvp !== 'out' && (
                  <label className="who-homes">
                    <input type="checkbox" checked={m.help === 'yes'} disabled={approving !== null} aria-label={`${m.name} can add ideas`}
                      onChange={(e) => { setApproving(m.id); setPicked(e.target.checked ? m.id : null); void setHelpsPlan(m.id, e.target.checked).finally(() => setApproving(null)); }} />
                    Can add ideas
                  </label>
                )}
                {picked === m.id && m.help === 'yes' && <small className="who-offered who-note" role="status">Let them know: they can add ideas from their invite link.</small>}
                {homes && !m.lapsed && m.rsvp !== 'out' && (
                  <label className="who-homes">
                    <input type="checkbox" checked={!!m.seesHomes} disabled={approving !== null} aria-label={`${m.name} can see home addresses`}
                      onChange={(e) => { setApproving(m.id); void setSeesHomes(m.id, e.target.checked).finally(() => setApproving(null)); }} />
                    Can see home addresses
                  </label>
                )}
                {m.letBackIn && !m.rsvp && <small className="who-offered who-note">Let them know: their link works again until the Venture starts.</small>}
              </li>
            ))}
          </ul>
        )}
        {/* The people come first; how many can join, and the planning headcount, are settings under them. */}
        <div className="card stack-sm">
          {/* It stays after a lock, because anyone with the link can RSVP until RSVP by (PRD v0.89). */}
          <Field label="Max crew opt-ins" hint="Raise it to make room for more people.">
            <NumberInput value={limit ?? null} min={least} onChange={setLimit} aria-label="Max crew opt-ins" />
          </Field>
          <p className="muted small">Your planning headcount is {headcount}.</p>
        </div>
      </>}
    </div>
  );
}
