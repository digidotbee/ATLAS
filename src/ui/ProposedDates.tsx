import { useState } from 'react';
import {
  addRange,
  daysInclusive,
  lengthLabel,
  proposedDays,
  removeRun,
  runsOf,
  struckDays,
  toggleDay,
  type Proposal,
} from '../domain/proposal';
import { X } from 'lucide-react';
import { addDays, longDate, monthOfDay, monthSpan, monthsFrom } from '../domain/calendarDays';
import { formatDate, NumberInput, todayISO } from './common';
import { MonthCalendar, type DayLook } from './MonthCalendar';

/** Months shown at first, and added by **Show more months**. */
const FIRST_MONTHS = 13;
const MORE_MONTHS = 12;

/** A run of proposed days in words, e.g. "Fri, Jun 4 – Mon, Jun 7". */
export function runText(run: { start: string; end: string }): string {
  const day = (iso: string) => formatDate(iso, { weekday: 'short', month: 'short', day: 'numeric' });
  return run.start === run.end ? day(run.start) : `${day(run.start)} – ${day(run.end)}`;
}

/**
 * The optional length (LAUNCH-03, D5): **One day or evening**, or **N nights**.
 * Tapping the chosen option again clears it.
 */
export function LengthPicker({ value, onChange }: { value: number | null; onChange: (nights: number | null) => void }) {
  const nights = value !== null && value > 0;
  return (
    <div className="stack-sm proposed-dates">
      <div className="chips" role="group" aria-label="Length (optional)">
        <button type="button" className={`chip${value === 0 ? ' on' : ''}`} aria-pressed={value === 0} onClick={() => onChange(value === 0 ? null : 0)}>
          One day or evening
        </button>
        <button type="button" className={`chip${nights ? ' on' : ''}`} aria-pressed={nights} onClick={() => onChange(nights ? null : 2)}>
          Nights
        </button>
      </div>
      {nights && (
        <label className="proposal-nights">
          <NumberInput value={value} min={1} onChange={(v) => onChange(v === null ? 1 : Math.min(91, Math.max(1, Math.round(v))))} aria-label="Number of nights" />
          <span>{value === 1 ? 'night' : 'nights'}</span>
        </label>
      )}
    </div>
  );
}

/**
 * The Planner proposes dates on one calendar (LAUNCH-03): tap a first and last day to add a range,
 * tap a proposed day to strike it out, tap a struck day to propose it again.
 */
export function ProposedDates({ proposal, onChange }: { proposal: Proposal; onChange: (next: Proposal) => void }) {
  const today = todayISO();
  const days = proposedDays(proposal);
  const proposed = new Set(days);
  const struck = new Set(struckDays(proposal));
  const runs = runsOf(days);
  const [pending, setPending] = useState<string | null>(null);
  const [count, setCount] = useState(FIRST_MONTHS);
  const thisMonth = monthOfDay(today);
  const first = days[0] && monthOfDay(days[0]) < thisMonth ? monthOfDay(days[0]) : thisMonth;
  // Always reach the month of the last proposed or struck day, however far ahead it is.
  const lastDay = [...days, ...struck].sort().pop();

  function tap(value: string) {
    if (pending) {
      onChange(addRange(proposal, { start: pending, end: value }));
      setPending(null);
    } else if (proposed.has(value) || struck.has(value)) {
      onChange(toggleDay(proposal, value));
    } else {
      setPending(value);
    }
  }

  const look = (value: string): DayLook => {
    const isProposed = proposed.has(value);
    const state = value === pending ? 'first day of a new range' : isProposed ? 'proposed' : struck.has(value) ? 'struck out' : 'not proposed';
    const runEnd = isProposed && (!proposed.has(addDays(value, -1)) || !proposed.has(addDays(value, 1)));
    return {
      kind: value < today ? 'past' : 'pick',
      label: `${longDate(value)}, ${state}`,
      band: isProposed,
      solid: value === pending || runEnd,
      struck: struck.has(value),
      pressed: isProposed,
    };
  };

  return (
    <div className="stack-sm proposed-dates">
      <div className="calendar-picker proposal-calendar" role="group" aria-label="Proposed dates">
        <p className="calendar-selection proposal-hint" aria-live="polite">
          {pending ? (
            <>
              <span>Starts {formatDate(pending, { month: 'short', day: 'numeric' })}. Tap the last day.</span>
              <button type="button" className="proposal-link" onClick={() => setPending(null)}>Cancel</button>
            </>
          ) : (
            <span>{days.length ? 'Tap a proposed day to strike it out, or tap two more days to add a range.' : 'Tap the first and last day of a range.'}</span>
          )}
        </p>
        <MonthCalendar months={monthsFrom(first, Math.max(count, lastDay ? monthSpan(first, monthOfDay(lastDay)) : 0))} look={look} onTap={tap} scrollTo={days[0] ?? today} onMore={() => setCount((c) => c + MORE_MONTHS)} />
      </div>
      {runs.length > 0 && (
        <ul className="proposal-runs" aria-label="Proposed date ranges">
          {runs.map((run) => {
            const count = daysInclusive(run.start, run.end);
            return (
              <li key={run.start}>
                <span>
                  {runText(run)}
                  <small>{count === 1 ? '1 day' : `${count} days`}</small>
                </span>
                <button type="button" className="proposal-remove" aria-label={`Remove ${runText(run)}`} onClick={() => onChange(removeRun(proposal, run))}>
                  <X aria-hidden="true" size={16} strokeWidth={2.2} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export { lengthLabel };
