import { ChevronDown } from 'lucide-react';
import { scheduleText } from '../domain/dateChange';
import type { Stretch } from '../domain/stretches';
import { stretchSummary } from '../domain/stretches';
import { Reveal } from './Reveal';

/** "Fri, Jun 11 – Sun, Jun 13", or one day. */
export const stretchName = (s: Stretch) => scheduleText({ start: s.start, end: s.end });

/**
 * The best stretches of the Planner's length (DATE-01, PRD *Date Lock-In*), best first, each with
 * its summary, such as **4 for all 3 days · 1 for Saturday only**. Tapping one chooses it on the
 * calendar above, so the lock button names it, and opens who can make which days.
 */
export function BestStretches({ stretches, oneDay, chosen, open, onOpen }: {
  stretches: Stretch[];
  oneDay: boolean;
  /** The first day of what's chosen on the calendar, whether or not its row is open. */
  chosen: string | null;
  open: string | null;
  onOpen: (s: Stretch | null) => void;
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
                aria-current={chosen === s.start || undefined} onClick={() => onOpen(expanded ? null : s)}>
                <span className="stretch-dates">{stretchName(s)}</span>
                <span className="stretch-summary">{stretchSummary(s)}</span>
                <ChevronDown size={18} aria-hidden />
              </button>
              <Reveal id={id} open={expanded}>
                <ul className="stretch-who" aria-label={`Who can make ${stretchName(s)}`}>
                  {s.who.map((w) => <li key={w.id}><strong>{w.name}{w.party > 1 && ` + ${w.party - 1}`}</strong> · {w.label}</li>)}
                </ul>
              </Reveal>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
