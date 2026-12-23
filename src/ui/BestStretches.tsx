import { scheduleText } from '../domain/dateChange';
import type { Stretch } from '../domain/stretches';
import { stretchSummary } from '../domain/stretches';

/** "Fri, Jun 11 – Sun, Jun 13", or one day. */
export const stretchName = (s: Stretch) => scheduleText({ start: s.start, end: s.end });

/**
 * The best stretches of the Planner's length (DATE-01, PRD *Date Lock-In*), best first, each with
 * its summary, such as **4 for all 3 days · 1 for Saturday only**. Tapping one opens who can make
 * which days and rings it on the calendar below.
 */
export function BestStretches({ stretches, oneDay, open, onOpen }: {
  stretches: Stretch[];
  oneDay: boolean;
  open: string | null;
  onOpen: (start: string | null) => void;
}) {
  if (stretches.length === 0) return null;
  return (
    <div className="best-stretches stack-sm">
      <h4>{oneDay ? 'Best days' : 'Best stretches'}</h4>
      <ol className="stretch-list">
        {stretches.map((s) => {
          const expanded = open === s.start;
          const id = `stretch-${s.start}`;
          return (
            <li key={s.start}>
              <button type="button" className="stretch-option" aria-expanded={expanded} aria-controls={id}
                onClick={() => onOpen(expanded ? null : s.start)}>
                <span className="stretch-dates">{stretchName(s)}</span>
                <span className="stretch-summary">{stretchSummary(s)}</span>
              </button>
              {expanded && (
                <ul className="stretch-who" id={id} aria-label={`Who can make ${stretchName(s)}`}>
                  {s.who.map((w) => <li key={w.id}><strong>{w.name}</strong> · {w.label}</li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
