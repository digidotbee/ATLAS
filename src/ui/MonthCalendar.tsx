import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { addDays, addMonths, isIsoDay, monthOfDay, monthSpan, monthsFrom, monthTitle, monthWeeks, weekdayNames } from '../domain/calendarDays';
import { todayISO } from './common';
import { Reveal } from './Reveal';

/**
 * How one day looks and behaves. `pick` days are buttons; `read` days are shown, read-only, at
 * full strength (the counts per day); `quiet` days are shown dimmer and can't be chosen (a day
 * that isn't proposed); `past` days are disabled buttons.
 */
export interface DayLook {
  kind: 'pick' | 'read' | 'quiet' | 'past';
  /** Screen-reader name, read in place of the number. */
  label: string;
  /** Part of a range: days in a row join into one band with rounded ends. */
  band?: boolean;
  /** A filled circle: a range's first or last day, a chosen day, a single selection. */
  solid?: boolean;
  /** Struck out by the Planner: the run splits here. */
  struck?: boolean;
  /** Part of the date being changed: a dashed ring, so the old date stays in view (D7). */
  was?: boolean;
  /** How many people can make it, from 0 (none) to 3 (most), as a fill. */
  heat?: 0 | 1 | 2 | 3;
  /** A small line under the number, such as a count. */
  sub?: string;
  /** Ringed: the day whose details show below the calendar. */
  current?: boolean;
  pressed?: boolean;
}

interface Props {
  /** Names the whole calendar for screen readers, when nothing around it does. */
  label?: string;
  /** The months to show, `YYYY-MM`, stacked top to bottom. */
  months: string[];
  /** Only show the weeks that hold one of these days. */
  onlyWeeksWith?: ReadonlySet<string>;
  look: (day: string) => DayLook;
  onTap?: (day: string) => void;
  /** Offers **Show earlier months** above the first month. */
  onEarlier?: () => void;
  /** Offers **Show more months** under the last month. */
  onMore?: () => void;
  className?: string;
  /** The month names' heading level: 2 where the page's h1 comes right before the calendar. */
  headingLevel?: 2 | 3;
}

/**
 * The one month grid behind every calendar (December 2026): setting a date, proposing dates, the
 * Crew's answer and the counts per day. Months stack in the page, with no scroll box of their own, so a swipe always moves the page (Dot, December 20); a range is one
 * band with rounded ends; today carries a small dot; days that can't be chosen are simply quieter.
 * Arrow keys move between days (one Tab stop), following the WAI-ARIA date grid pattern.
 */
export function MonthCalendar({ label, months, onlyWeeksWith, look, onTap, onEarlier, onMore, className, headingLevel = 3 }: Props) {
  const Heading: 'h2' | 'h3' = `h${headingLevel}`;
  const today = todayISO();
  const root = useRef<HTMLDivElement>(null);
  // Months added later (**Show more months**) open into place; the first ones are simply there.
  const added = useRef(false);
  useEffect(() => { added.current = true; }, []);
  const weekdays = weekdayNames();
  const grids = months.map((month) => ({ month, weeks: monthWeeks(month, onlyWeeksWith) }));
  const pickable = grids.flatMap((g) => g.weeks.flat()).filter((d): d is string => d !== null && look(d).kind === 'pick');
  const preferred = pickable.find((d) => look(d).solid || look(d).pressed) ?? pickable.find((d) => d >= today) ?? pickable[0];
  const [focusDay, setFocusDay] = useState<string | null>(null);
  const tabStop = focusDay && pickable.includes(focusDay) ? focusDay : preferred;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const from = (e.target as HTMLElement).dataset.day;
    if (!from) return;
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next: string | undefined;
    if (e.key in steps) {
      const set = new Set(pickable);
      let d = from;
      for (let i = 0; i < 62 && !next; i++) {
        d = addDays(d, steps[e.key]);
        if (set.has(d)) next = d;
      }
    } else if (e.key === 'Home') next = pickable[0];
    else if (e.key === 'End') next = pickable[pickable.length - 1];
    else return;
    e.preventDefault();
    if (!next) return;
    setFocusDay(next);
    root.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  }

  const body = grids.map(({ month, weeks }) => (
    <Reveal key={month} open enter={added.current}><div className="mc-month" role="group" aria-label={monthTitle(month)} data-month={month}>
      <Heading className="mc-month-title">{monthTitle(month)}</Heading>
      <div className="mc-days">
        {weeks.flat().map((day, i, cells) => {
          if (!day) return <span key={`blank-${i}`} className="mc-cell" aria-hidden="true" />;
          const l = look(day);
          const col = i % 7;
          const joinsBefore = l.band && col > 0 && cells[i - 1] !== null && look(addDays(day, -1)).band;
          const joinsAfter = l.band && col < 6 && cells[i + 1] !== null && look(addDays(day, 1)).band;
          const cell = ['mc-cell', l.band ? 'band' : '', l.band && !joinsBefore ? 'band-start' : '', l.band && !joinsAfter ? 'band-end' : ''].filter(Boolean).join(' ');
          const cls = ['mc-day', l.solid ? 'solid' : '', l.struck ? 'struck' : '', l.was ? 'was' : '', l.kind === 'quiet' ? 'quiet' : '', l.heat ? `heat-${l.heat}` : '', l.current ? 'current' : '', day === today ? 'today' : ''].filter(Boolean).join(' ');
          const content = (
            <>
              <span className="mc-num">{Number(day.slice(8))}</span>
              {l.sub !== undefined && <span className="mc-sub" aria-hidden="true">{l.sub}</span>}
            </>
          );
          return (
            <span key={day} className={cell}>
              {l.kind === 'quiet' || l.kind === 'read' ? (
                <span className={cls} role="img" aria-label={l.label}>{content}</span>
              ) : (
                <button
                  type="button"
                  className={cls}
                  data-day={day}
                  aria-label={l.label}
                  aria-pressed={l.pressed ?? Boolean(l.solid)}
                  disabled={l.kind === 'past'}
                  tabIndex={day === tabStop ? 0 : -1}
                  onFocus={() => setFocusDay(day)}
                  onClick={() => onTap?.(day)}
                >
                  {content}
                </button>
              )}
            </span>
          );
        })}
      </div>
    </div></Reveal>
  ));

  return (
    <div ref={root} className={['month-calendar', className].filter(Boolean).join(' ')} role={label ? 'group' : undefined} aria-label={label} onKeyDown={onKeyDown}>
      <div className="mc-weekdays" aria-hidden="true">
        {weekdays.map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}
      </div>
      {onEarlier && (
        <button type="button" className="mc-more" onClick={onEarlier}>Show earlier months</button>
      )}
      {body}
      {onMore && (
        <button type="button" className="mc-more" onClick={onMore}>Show more months</button>
      )}
    </div>
  );
}

const FIRST_MONTHS = 2;
const MORE_MONTHS = 3;

/**
 * Which months a picking calendar shows: two at first, starting with the selection's month (or this
 * month when nothing is chosen), and always reaching the last chosen day. **Show more months** adds
 * three after; **Show earlier months** adds three before, back to this month. A selection years
 * ahead draws only its own months, never every month in between (December 20, 2026).
 */
export function useMonthWindow(selected: string[]) {
  const thisMonth = monthOfDay(todayISO());
  const chosen = selected.filter(isIsoDay).sort();
  const [start, setStart] = useState(() => (chosen[0] ? monthOfDay(chosen[0]) : thisMonth));
  const [end, setEnd] = useState(() => addMonths(start, FIRST_MONTHS - 1));
  const lastChosen = chosen.length ? monthOfDay(chosen[chosen.length - 1]) : start;
  const from = chosen[0] && monthOfDay(chosen[0]) < start ? monthOfDay(chosen[0]) : start;
  const to = [end, lastChosen].sort().pop()!;
  return {
    months: monthsFrom(from, monthSpan(from, to)),
    onMore: () => setEnd(addMonths(to, MORE_MONTHS)),
    onEarlier: from > thisMonth ? () => setStart([addMonths(from, -MORE_MONTHS), thisMonth].sort().pop()!) : undefined,
  };
}
