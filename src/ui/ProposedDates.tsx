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
import { formatDate, NumberInput, todayISO } from './common';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function monthOf(iso: string): Date {
  if (ISO_DATE.test(iso)) return new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1));
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
}

const monthNumber = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function longDate(value: string): string {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
  new Date(Date.UTC(2023, 0, index + 1)).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }),
);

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
  const [month, setMonth] = useState(() => monthOf(days[0] ?? ''));
  const [pending, setPending] = useState<string | null>(null);
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const monthTitle = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const earliestMonth = Math.min(monthNumber(monthOf('')), days[0] ? monthNumber(monthOf(days[0])) : Infinity);
  const cells: (number | null)[] = [
    ...new Array<number | null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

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

  return (
    <div className="stack-sm proposed-dates">
      <div className="calendar-picker proposal-calendar" role="group" aria-label="Proposed dates">
        <div className="calendar-picker-head">
          <div className="calendar-month-nav calendar-month-nav-centered">
            <button type="button" className="calendar-nav" aria-label="Previous month" disabled={monthNumber(month) <= earliestMonth} onClick={() => setMonth(new Date(Date.UTC(year, monthIndex - 1, 1)))}>
              ‹
            </button>
            <span aria-live="polite">{monthTitle}</span>
            <button type="button" className="calendar-nav" aria-label="Next month" onClick={() => setMonth(new Date(Date.UTC(year, monthIndex + 1, 1)))}>
              ›
            </button>
          </div>
        </div>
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
        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="calendar-days">
          {cells.map((day, index) => {
            if (day === null) return <span key={`empty-${index}`} aria-hidden="true" />;
            const value = isoDate(year, monthIndex, day);
            const state = value === pending ? 'first day of a new range' : proposed.has(value) ? 'proposed' : struck.has(value) ? 'struck out' : 'not proposed';
            const classes = [
              'calendar-day',
              value === pending ? 'selected' : '',
              proposed.has(value) ? 'in-range' : '',
              struck.has(value) ? 'struck' : '',
              value === today ? 'today' : '',
            ].filter(Boolean).join(' ');
            return (
              <button key={value} type="button" className={classes} aria-label={`${longDate(value)}, ${state}`} aria-pressed={proposed.has(value)} disabled={value < today} onClick={() => tap(value)}>
                {day}
              </button>
            );
          })}
        </div>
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
                <button type="button" className="proposal-link" aria-label={`Remove ${runText(run)}`} onClick={() => onChange(removeRun(proposal, run))}>
                  Remove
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
