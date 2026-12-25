import { useState } from 'react';
import { longDate, monthOfDay } from '../domain/calendarDays';
import { daysOfRuns, heatOf, tapDay, type Run } from '../domain/crewAnswer';
import { MonthCalendar, type DayLook } from './MonthCalendar';

const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthsOf = (days: string[]) => [...new Set(days.map(monthOfDay))];

interface CalendarProps {
  runs: Run[];
  selected: string[];
  onChange: (days: string[]) => void;
  readOnly?: boolean;
}

/**
 * The Crew's availability calendar (CREW-06) on the shared month grid: one grid for each month with
 * proposed days, showing only the weeks that hold them. Proposed days sit on a tinted band; days
 * not proposed are quieter and can't be chosen. Chosen days are solid circles on the band.
 * Taps follow Dot's December 17 rule (`tapDay`); **Available every day** selects every proposed day.
 */
export function CrewCalendar({ runs, selected, onChange, readOnly = false }: CalendarProps) {
  const proposed = daysOfRuns(runs);
  const isProposed = new Set(proposed);
  const chosen = new Set(selected);
  const [pending, setPending] = useState<string | null>(null);
  const tap = (day: string) => {
    const next = tapDay({ selected, pending }, day, proposed);
    setPending(next.pending);
    onChange(next.selected);
  };
  const look = (day: string): DayLook => {
    if (!isProposed.has(day)) return { kind: 'quiet', label: `${longDate(day)}, Not proposed` };
    const on = chosen.has(day);
    if (readOnly) return {
      kind: 'read', band: true, solid: on,
      label: `${longDate(day)}, ${on ? 'can make it' : 'proposed'}`,
    };
    return {
      kind: 'pick',
      label: `${longDate(day)}, ${day === pending ? 'first day of a range' : on ? 'can make it' : 'proposed'}`,
      band: true,
      solid: on || day === pending,
      pressed: on,
    };
  };
  return (
    <div className="proposed-dates crew-calendar stack-sm">
      {!readOnly && <>
        <p className="calendar-selection proposal-hint" aria-live="polite">
          {pending
            ? <span>Starts {shortDate(pending)}. Tap the last day.</span>
            : <span>Tap the first and last day of a range. Tap a chosen day to clear it.</span>}
        </p>
        <button type="button" className="chip" onClick={() => { setPending(null); onChange(proposed); }}>Available every day</button>
      </>}
      <div className="calendar-picker">
        <MonthCalendar months={monthsOf(proposed)} onlyWeeksWith={isProposed} look={look} onTap={readOnly ? undefined : tap} headingLevel={2} />
        <p className="crew-legend">
          <span><span className="crew-key proposed" aria-hidden="true" />Proposed</span>
          <span><span className="crew-key chosen" aria-hidden="true" />You can make it</span>
        </p>
      </div>
    </div>
  );
}

/** The heat map's legend, shared with **Change the date** (D7). */
export function HeatKeys() {
  return <>
    <span><span className="crew-key heat-1" aria-hidden="true" /><span className="crew-key heat-2" aria-hidden="true" /><span className="crew-key heat-3" aria-hidden="true" />Fewer to more of your Crew</span>
    <span>The small number is how many people can make that day</span>
  </>;
}

/**
 * Review dates' counts per day (M2 part 5, PRD *Date Lock-In*) on the same month grid: each proposed
 * day sits on the band with its count beneath the date, filled light, medium or solid for fewer to
 * more of the Crew. It's also where the Planner chooses what to lock (DATE-03, PRD v0.63): days that
 * `canPick` allows are buttons, and the chosen days are ringed over the counts.
 */
export function DayCounts({ runs, counts, total, chosen = [], canPick, onTap }: {
  runs: Run[]; counts: Map<string, number>; total: number;
  /** The days about to be locked. */
  chosen?: string[];
  canPick?: (day: string) => boolean;
  onTap?: (day: string) => void;
}) {
  const proposed = daysOfRuns(runs);
  const isProposed = new Set(proposed);
  const picked = new Set(chosen);
  const look = (day: string): DayLook => {
    if (!isProposed.has(day)) return { kind: 'quiet', label: `${longDate(day)}, Not proposed` };
    const c = counts.get(day) ?? 0;
    const on = picked.has(day);
    return {
      kind: onTap && canPick?.(day) ? 'pick' : 'read', label: `${longDate(day)}, ${c} of ${total} can make it${on ? ', chosen' : ''}`,
      band: true, heat: heatOf(c, total), sub: String(c), current: on, pressed: on,
    };
  };
  return (
    <div className="proposed-dates crew-calendar day-counts stack-sm">
      <div className="calendar-picker">
        <MonthCalendar months={monthsOf(proposed)} onlyWeeksWith={isProposed} look={look} onTap={onTap} />
        <p className="crew-legend">
          <HeatKeys />
          {chosen.length > 0 && <span><span className="crew-key ringed" aria-hidden="true" />Your pick</span>}
        </p>
      </div>
    </div>
  );
}
