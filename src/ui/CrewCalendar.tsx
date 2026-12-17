import { useState } from 'react';
import { daysOfRuns, tapDay, weeksToShow, type Run } from '../domain/crewAnswer';

const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Date(Date.UTC(2023, 0, i + 1)).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }),
);
const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const monthTitle = (month: string) =>
  new Date(`${month}-01T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * The Crew's availability calendar (CREW-06). One month grid for each month with proposed days,
 * showing only the weeks that hold them; days not proposed show a red X and can't be chosen.
 * Taps follow Dot's December 17 rule (`tapDay`); **Available every day** selects every proposed day.
 */
export function CrewCalendar({ runs, selected, onChange }: { runs: Run[]; selected: string[]; onChange: (days: string[]) => void }) {
  const proposed = daysOfRuns(runs);
  const isProposed = new Set(proposed);
  const chosen = new Set(selected);
  const [pending, setPending] = useState<string | null>(null);
  const tap = (day: string) => {
    const next = tapDay({ selected, pending }, day, proposed);
    setPending(next.pending);
    onChange(next.selected);
  };
  return (
    <div className="proposed-dates crew-calendar stack-sm">
      <p className="calendar-selection proposal-hint" aria-live="polite">
        {pending
          ? <span>Starts {new Date(`${pending}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}. Tap the last day.</span>
          : <span>Tap the first and last day of a range. Tap a chosen day to clear it.</span>}
      </p>
      <button type="button" className="chip" onClick={() => { setPending(null); onChange(proposed); }}>Available every day</button>
      {weeksToShow(proposed).map(({ month, weeks }) => (
        <div key={month} className="calendar-picker" role="group" aria-label={monthTitle(month)}>
          <div className="calendar-picker-head"><span className="crew-month">{monthTitle(month)}</span></div>
          <div className="calendar-weekdays" aria-hidden="true">
            {WEEKDAYS.map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}
          </div>
          <div className="calendar-days">
            {weeks.flat().map((day, i) => {
              if (!day) return <span key={`${month}-e${i}`} aria-hidden="true" />;
              const n = Number(day.slice(8));
              if (!isProposed.has(day)) {
                return <span key={day} className="calendar-day not-proposed" role="img" aria-label={`${longDate(day)}, Not proposed`}>{n}</span>;
              }
              const on = chosen.has(day);
              const classes = ['calendar-day', on ? 'in-range' : '', day === pending ? 'selected' : ''].filter(Boolean).join(' ');
              return (
                <button key={day} type="button" className={classes} aria-pressed={on}
                  aria-label={`${longDate(day)}, ${day === pending ? 'first day of a range' : on ? 'can make it' : 'proposed'}`}
                  onClick={() => tap(day)}>
                  {n}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="crew-legend"><span className="crew-x" aria-hidden="true">✕</span> Not proposed</p>
    </div>
  );
}

/**
 * Review dates' counts per day (M2 part 5, PRD *Date Lock-In*): the same month grids, read-only,
 * each proposed day showing how many people can make it. Ranked stretches arrive in M4.
 */
export function DayCounts({ runs, counts, total }: { runs: Run[]; counts: Map<string, number>; total: number }) {
  const proposed = daysOfRuns(runs);
  const isProposed = new Set(proposed);
  return (
    <div className="proposed-dates crew-calendar day-counts stack-sm">
      {weeksToShow(proposed).map(({ month, weeks }) => (
        <div key={month} className="calendar-picker" role="group" aria-label={monthTitle(month)}>
          <div className="calendar-picker-head"><span className="crew-month">{monthTitle(month)}</span></div>
          <div className="calendar-weekdays" aria-hidden="true">
            {WEEKDAYS.map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}
          </div>
          <div className="calendar-days">
            {weeks.flat().map((day, i) => {
              if (!day) return <span key={`${month}-e${i}`} aria-hidden="true" />;
              const n = Number(day.slice(8));
              if (!isProposed.has(day)) {
                return <span key={day} className="calendar-day not-proposed" role="img" aria-label={`${longDate(day)}, Not proposed`}>{n}</span>;
              }
              const c = counts.get(day) ?? 0;
              return (
                <span key={day} className={`calendar-day day-count${c > 0 ? ' has-count' : ''}`} role="img"
                  aria-label={`${longDate(day)}, ${c} of ${total} can make it`}>
                  {n}<span className="day-count-n" aria-hidden="true">{c}</span>
                </span>
              );
            })}
          </div>
        </div>
      ))}
      <p className="crew-legend"><span className="crew-x" aria-hidden="true">✕</span> Not proposed · the small number is how many people can make that day</p>
    </div>
  );
}
