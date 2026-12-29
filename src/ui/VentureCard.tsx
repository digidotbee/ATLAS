import { useId, type ReactNode } from 'react';
import { formatMoney, peopleLine } from '../domain/budgetDisplay';
import { ventureThumbSvg } from '../domain/card/svg';
import { chosenDate, summarize } from '../domain/budget';
import { endsNextDay } from '../domain/newTrip';
import { proposedRuns } from '../domain/proposal';
import { plannerZoneSuffix, ventureTimeZone } from '../domain/timeZone';
import type { Trip } from '../domain/types';
import { formatDate, formatLocalTime, NEXT_DAY_SUFFIX } from './common';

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

export function whenText(t: Trip, placement: 'card' | 'board' = 'card'): string {
  const d = chosenDate(t);
  if (d) {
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
    return `${dateText}${timeText ? ` · ${timeText}${zone}${nextDay}` : ''}`;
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
      optInBy ? ` · Pick your dates by ${day(optInBy.split('T')[0])}${optInBy.includes('T') ? ` at ${formatLocalTime(optInBy.split('T')[1])}${optInZone}` : ''}` : ''
    }`;
  }
  return 'Dates not set';
}

/** What the budget says in one line: what's left once something is priced, else the target itself. */
export function budgetLine(t: Trip): string {
  const s = summarize(t);
  const money = (n: number) => formatMoney(n, t.currency);
  if (s.budget === null || s.remaining === null) return s.committed > 0 ? `${money(s.committed)} tracked` : '';
  // The cushion isn't spending, so an untouched budget reads as itself, not as partly gone.
  if (s.committed === 0) return `${money(s.budget)} budget`;
  return s.remaining < 0 ? `${money(-s.remaining)} over ${money(s.budget)}` : `${money(s.remaining)} left of ${money(s.budget)}`;
}

/** Where it is, without repeating a Venture named after its place. */
export const placeLine = (t: Trip) => [t.destination !== t.name && t.destination, t.region].filter(Boolean).join(' · ');

/** The people, the money and whether it's booked: the quiet line under a Venture. */
export const standing = (t: Trip, spots: number | null) =>
  [tripStatus(t).key === 'booked' && 'Booked', peopleLine(t, spots), budgetLine(t)].filter(Boolean).join(' · ');

/** One Venture in a list: its photo or printed picture, name, dates, place and standing. The parent owns navigation, storage and actions. */
export function VentureCard({ t, link, actions, photo, spots = null, heading: Name = 'h3' }: { t: Trip; link: string; photo?: string; actions?: ReactNode; spots?: number | null; heading?: 'h2' | 'h3' }) {
  const id = `thumb-${useId()}`;
  const place = placeLine(t);
  const quiet = t.cancelledAt ? '' : standing(t, spots);
  return (
    <article className="venture-row">
      {photo === undefined
        ? <div className="venture-thumb" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ventureThumbSvg(t.id, id) }} />
        : <div className="venture-thumb" aria-hidden="true">{photo && <img src={photo} alt="" />}</div>}
      <div className="venture-row-main">
        <Name><a className="stretched" href={link}>{t.name}</a></Name>
        <p>{t.cancelledAt ? <><strong className="venture-cancelled">Cancelled</strong> · {whenText(t)}</> : whenText(t)}</p>
        {place && <p>{place}</p>}
        {quiet && <p className="venture-row-quiet">{quiet}</p>}
      </div>
      {actions}
    </article>
  );
}
