import { peopleLine } from '../domain/budgetDisplay';
import type { ReactNode } from 'react';
import { chosenDate, nightsBetween, summarize } from '../domain/budget';
import { endsNextDay } from '../domain/newTrip';
import { proposedRuns } from '../domain/proposal';
import { plannerZoneSuffix, ventureTimeZone } from '../domain/timeZone';
import type { Trip } from '../domain/types';
import { BudgetMeter } from './BudgetPanel';
import { formatDate, formatLocalTime, Money, NEXT_DAY_SUFFIX } from './common';

type Status = { key: 'booked' | 'dates' | 'planning' | 'draft'; label: string };

/** Only the Planner can mark items booked. A verified quote is still just a quote. */
export function tripStatus(t: Trip): Status {
  const d = chosenDate(t);
  if (d) {
    const selected = t.candidates.filter((c) => c.status === 'selected');
    if (selected.length > 0 && selected.every(c => c.booked)) return { key: 'booked', label: 'Booked' };
    return { key: 'dates', label: 'Dates set' };
  }
  if (t.availability || (t.windows ?? []).length > 0) return { key: 'planning', label: 'In planning' };
  return { key: 'draft', label: 'Draft' };
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

export function whenText(t: Trip, placement: 'card' | 'board' = 'card'): string {
  const d = chosenDate(t);
  if (d) {
    const n = nightsBetween(d.start, d.end);
    const dateText =
      d.start === d.end
        ? formatDate(d.start, { month: 'short', day: 'numeric', year: 'numeric' })
        : `${formatDate(d.start)} – ${formatDate(d.end, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    const timeText =
      d.startTime && d.endTime
        ? `${formatLocalTime(d.startTime)}–${formatLocalTime(d.endTime)}`
        : d.startTime
          ? `Starts ${formatLocalTime(d.startTime)}`
          : d.endTime
            ? `Until ${formatLocalTime(d.endTime)}`
            : '';
    const zone = timeText ? plannerZoneSuffix(ventureTimeZone(t), `${d.start}T${d.startTime || d.endTime}`) : '';
    const nextDay = endsNextDay(d) ? NEXT_DAY_SUFFIX : '';
    return `${dateText}${timeText ? ` · ${timeText}${zone}${nextDay}` : placement === 'card' && n && n > 0 ? ` · ${n} nights` : ''}`;
  }
  if (t.availability) {
    const optInBy = t.availability.optInBy;
    const day = (iso: string) => formatDate(iso, placement === 'board' ? { month: 'short', day: 'numeric', year: 'numeric' } : undefined);
    const optInZone = optInBy?.includes('T') ? plannerZoneSuffix(ventureTimeZone(t), optInBy) : '';
    // Proposed dates (D5): each unbroken run, or an older Venture's whole window.
    const runs = proposedRuns(t.availability)
      .map((r) => (r.start === r.end ? day(r.start) : `${day(r.start)} – ${day(r.end)}`))
      .join(' · ');
    const prefix = t.availability.proposedRanges ? '' : 'Available ';
    return `${prefix}${runs}${
      optInBy ? ` · Opt in by ${day(optInBy.split('T')[0])}${optInBy.includes('T') ? ` at ${formatLocalTime(optInBy.split('T')[1])}${optInZone}` : ''}` : ''
    }`;
  }
  return 'Dates not set';
}

/** Shared presentational Venture card. Parent owns navigation, storage and actions. */
export function VentureCard({ t, featured, upcoming, link, actions, spots = null }: { t: Trip; featured?: boolean; upcoming?: boolean; link: string; actions?: ReactNode; spots?: number | null }) {
  const who = peopleLine(t, spots);
  const status = tripStatus(t);
  const d = chosenDate(t);
  const s = summarize(t);
  return (
    <article className={`trip-row${featured ? ' featured' : ''}${upcoming ? ' upcoming' : ''}`}>
      <div className="trip-row-main">
        {featured ? <span className="eyebrow">Next Venture</span> : t.region && <span className="trip-row-region">{t.region}</span>}
        <h3>
          <a className="stretched" href={link}>
            {t.name}
          </a>
        </h3>
        <p className="trip-row-when">
          <CalendarIcon />
          <span>{whenText(t)}</span>
        </p>
      </div>
      <div className="trip-row-side">
        <span className={`chip chip-${status.key}`}>{status.label}</span>
        {d ? (
          <div className="trip-row-budget">
            <BudgetMeter summary={s} currency={t.currency} compact />
            {s.budget === null || s.remaining === null || t.budgetTotal === null ? (
              <span className="muted">No budget target · <Money amount={s.committed} currency={t.currency} /> tracked</span>
            ) : (
              <span className={s.remaining < 0 ? 'over' : s.remaining < s.budget * 0.1 ? 'low' : ''}>
                <Money amount={s.remaining} currency={t.currency} /> left of <Money amount={s.budget} currency={t.currency} />
              </span>
            )}
          </div>
        ) : (
          <span className="trip-row-budget muted">
            {t.budgetTotal === null ? 'No budget target' : <Money amount={t.budgetTotal} currency={t.currency} />}
            {who && ` · ${who}`}
          </span>
        )}
      </div>
      {actions}
    </article>
  );
}
