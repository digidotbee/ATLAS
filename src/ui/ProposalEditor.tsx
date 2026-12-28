import { useState, type ReactNode } from 'react';
import { optInDeadlineAfter } from '../domain/newTrip';
import { lengthLabel, proposalAvailability, proposalErrors, proposalOf, proposedRuns, type Proposal } from '../domain/proposal';
import { ventureTimeZone } from '../domain/timeZone';
import type { Trip } from '../domain/types';
import { Banner, Field } from './common';
import { Reveal } from './Reveal';
import { LengthPicker, ProposedDates, runText } from './ProposedDates';

/** A proposal to edit: the saved one, or one range per run of an older Venture's window. */
function startingProposal(trip: Trip): Proposal {
  return proposalOf(trip.availability) ?? { ranges: proposedRuns(trip.availability), struck: [] };
}

/**
 * The Planner changes the proposed dates, the length and **Opt in by** after launch (LAUNCH-03),
 * with the same controls as Schedule. Nobody can answer before memberships exist (M2 part 3), so
 * nothing needs asking again yet; DATE-02's fresh answers apply once they do. `children` (choosing the
 * final date) shows only while the editor is closed, so one calendar is on screen at a time.
 */
export function ProposalEditor({ trip, update, children, onSaved }: {
  trip: Trip;
  update: (fn: (t: Trip) => Trip) => void;
  children?: ReactNode;
  /** After **Save proposed dates**; `changed` is false when the days, length and Opt in by are as before. */
  onSaved?: (changed: boolean) => void;
}) {
  const av = trip.availability;
  const [open, setOpen] = useState(false);
  const [proposal, setProposal] = useState<Proposal>(() => startingProposal(trip));
  const [length, setLength] = useState<number | null>(av?.lengthNights ?? null);
  const [optInBy, setOptInBy] = useState(av?.optInBy ?? '');
  const [errors, setErrors] = useState<string[]>([]);
  const zone = ventureTimeZone(trip);
  const runs = proposedRuns(av);
  const summary = [lengthLabel(av?.lengthNights), runs.map(runText).join(' · ')].filter(Boolean).join(' · ');

  function reset() {
    setProposal(startingProposal(trip));
    setLength(av?.lengthNights ?? null);
    setOptInBy(av?.optInBy ?? '');
    setErrors([]);
  }

  function save() {
    const errs = [...proposalErrors(proposal, length), ...(optInBy ? [] : ['Set a deadline for picking dates.'])];
    if (errs.length) {
      setErrors(errs);
      return;
    }
    const next = proposalAvailability(proposal, length, optInBy);
    const changed = JSON.stringify(proposedRuns(next)) !== JSON.stringify(runs)
      || next.optInBy !== (av?.optInBy ?? '') || (next.lengthNights ?? null) !== (av?.lengthNights ?? null);
    update((t) => ({
      ...t,
      availability: {
        ...next,
        preferredRanges: t.availability?.preferredRanges ?? [],
        idealDuration: t.availability?.idealDuration,
      },
      constraints: t.constraints ? { ...t.constraints, preferredNights: length } : t.constraints,
    }));
    setErrors([]);
    setOpen(false);
    onSaved?.(changed);
  }

  return (
    <div>
      <Reveal open={!open} lazy><div className="stack-sm proposed-dates">
        <p>Proposed dates{summary ? ` · ${summary}` : ''}</p>
        <button type="button" className="proposal-link" onClick={() => { reset(); setOpen(true); }}>
          Change proposed dates
        </button>
        {children}
      </div></Reveal>
      <Reveal open={open} lazy><div className="stack" role="group" aria-label="Change proposed dates">
        <div className="stack-sm">
          <h3>How long? (optional)</h3>
          <LengthPicker value={length} onChange={setLength} />
        </div>
        <div className="stack-sm">
          <h3>Which dates could work?</h3>
          <ProposedDates proposal={proposal} onChange={setProposal} />
        </div>
        <Field label="Pick your dates by" hint="Your Crew answers by this time.">
          <input type="datetime-local" value={optInBy} onChange={(e) => setOptInBy(e.target.value)} />
        </Field>
        <div className="chips" role="group" aria-label="Deadline shortcuts">
          <button type="button" className="chip" onClick={() => setOptInBy(optInDeadlineAfter(24, zone))}>In 24 hours</button>
          <button type="button" className="chip" onClick={() => setOptInBy(optInDeadlineAfter(72, zone))}>In 3 days</button>
        </div>
        {errors.length > 0 && (
          <Banner tone="error">
            {errors.length === 1 ? errors[0] : <ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          </Banner>
        )}
        <div className="actions">
          <button type="button" className="btn btn-primary btn-small" onClick={save}>Save proposed dates</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => { reset(); setOpen(false); }}>Cancel</button>
        </div>
      </div></Reveal>
    </div>
  );
}
