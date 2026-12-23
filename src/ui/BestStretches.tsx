import { ChevronDown } from 'lucide-react';
import { scheduleText } from '../domain/dateChange';
import type { Stretch } from '../domain/stretches';
import { stretchSummary } from '../domain/stretches';
import { Reveal } from './Reveal';

/** "Fri, Jun 11 – Sun, Jun 13", or one day. */
export const stretchName = (s: Stretch) => scheduleText({ start: s.start, end: s.end });

/**
 * The best stretches of the Planner's length (DATE-01, PRD *Date Lock-In*), best first, each with
 * its summary, such as **4 for all 3 days · 1 for Saturday only**. Tapping one opens who can make
 * which days, rings it on the calendar above and offers **Lock this time**. A chevron says each row
 * opens.
 */
export function BestStretches({ stretches, oneDay, today, open, onOpen, onLock }: {
  stretches: Stretch[];
  oneDay: boolean;
  /** Today where the Venture happens, not where the Planner is. */
  today: string;
  open: string | null;
  onOpen: (start: string | null) => void;
  /** Opens **Lock this time** for a stretch (DATE-03); a stretch that has begun doesn't offer it. */
  onLock: (s: Stretch) => void;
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
                <span className="stretch-dates" id={`${id}-dates`}>{stretchName(s)}</span>
                <span className="stretch-summary">{stretchSummary(s)}</span>
                <ChevronDown size={18} aria-hidden />
              </button>
              <Reveal id={id} open={expanded}>
                <ul className="stretch-who" aria-label={`Who can make ${stretchName(s)}`}>
                  {s.who.map((w) => <li key={w.id}><strong>{w.name}</strong> · {w.label}</li>)}
                </ul>
                {s.start >= today && <button type="button" className="btn btn-primary btn-small stretch-lock"
                  aria-describedby={`${id}-dates`} onClick={() => onLock(s)}>Lock this time</button>}
              </Reveal>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
