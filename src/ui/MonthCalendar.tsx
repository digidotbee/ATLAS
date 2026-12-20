import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { addDays, monthTitle, monthWeeks, weekdayNames } from '../domain/calendarDays';
import { todayISO } from './common';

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
  /** Scroll the months inside a box of their own, opening at this day's month. */
  scrollTo?: string;
  /** Offers **Show more months** at the end of a scrolling calendar. */
  onMore?: () => void;
  className?: string;
}

/**
 * The one month grid behind every calendar (December 2026): setting a date, proposing dates, the
 * Crew's answer and the counts per day. Months stack and scroll instead of paging; a range is one
 * band with rounded ends; today carries a small dot; days that can't be chosen are simply quieter.
 * Arrow keys move between days (one Tab stop), following the WAI-ARIA date grid pattern.
 */
export function MonthCalendar({ label, months, onlyWeeksWith, look, onTap, scrollTo, onMore, className }: Props) {
  const today = todayISO();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const weekdays = weekdayNames();
  const grids = months.map((month) => ({ month, weeks: monthWeeks(month, onlyWeeksWith) }));
  const pickable = grids.flatMap((g) => g.weeks.flat()).filter((d): d is string => d !== null && look(d).kind === 'pick');
  const preferred = pickable.find((d) => look(d).solid) ?? pickable.find((d) => d >= today) ?? pickable[0];
  const [focusDay, setFocusDay] = useState<string | null>(null);
  const tabStop = focusDay && pickable.includes(focusDay) ? focusDay : preferred;

  // Open a scrolling calendar at the month that holds the selection, without moving the page.
  const scrollMonth = scrollTo?.slice(0, 7);
  useEffect(() => {
    const box = scroller.current;
    if (!box || !scrollMonth) return;
    const target = box.querySelector<HTMLElement>(`[data-month="${scrollMonth}"]`);
    if (target) box.scrollTop = target.offsetTop - box.offsetTop;
    // Only on first render: later taps keep the reader where they are.
  }, []);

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
    <div key={month} className="mc-month" role="group" aria-label={monthTitle(month)} data-month={month}>
      <h3 className="mc-month-title">{monthTitle(month)}</h3>
      <div className="mc-days">
        {weeks.flat().map((day, i, cells) => {
          if (!day) return <span key={`${month}-${i}`} className="mc-cell" aria-hidden="true" />;
          const l = look(day);
          const col = i % 7;
          const joinsBefore = l.band && col > 0 && cells[i - 1] !== null && look(addDays(day, -1)).band;
          const joinsAfter = l.band && col < 6 && cells[i + 1] !== null && look(addDays(day, 1)).band;
          const cell = ['mc-cell', l.band ? 'band' : '', l.band && !joinsBefore ? 'band-start' : '', l.band && !joinsAfter ? 'band-end' : ''].filter(Boolean).join(' ');
          const cls = ['mc-day', l.solid ? 'solid' : '', l.struck ? 'struck' : '', l.kind === 'quiet' ? 'quiet' : '', l.heat ? `heat-${l.heat}` : '', l.current ? 'current' : '', day === today ? 'today' : ''].filter(Boolean).join(' ');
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
    </div>
  ));

  return (
    <div ref={root} className={['month-calendar', className].filter(Boolean).join(' ')} role={label ? 'group' : undefined} aria-label={label} onKeyDown={onKeyDown}>
      <div className="mc-weekdays" aria-hidden="true">
        {weekdays.map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}
      </div>
      {scrollTo !== undefined ? (
        <div ref={scroller} className="mc-scroll">
          {body}
          {onMore && (
            <button type="button" className="mc-more" onClick={onMore}>Show more months</button>
          )}
        </div>
      ) : body}
    </div>
  );
}
