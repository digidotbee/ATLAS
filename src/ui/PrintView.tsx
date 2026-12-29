import { ChevronLeft } from 'lucide-react';
import { candidateCost, chosenDate, summarize } from '../domain/budget';
import { buildItinerary } from '../domain/itinerary';
import { entryWhen } from '../domain/board';
import { byPart } from '../domain/dayParts';
import { claimed } from '../domain/gear';
import { endsNextDay } from '../domain/newTrip';
import { ventureTimeZone, zoneAbbreviation } from '../domain/timeZone';
import { CATEGORIES, type Candidate } from '../domain/types';
import { useVentures } from '../state/store';
import { slideMarkSvg } from '../domain/card/svg';
import { formatDate, formatLocalTime, formatWhen, Money, NEXT_DAY_SUFFIX } from './common';
import { href } from './router';

/** The printable one-page itinerary. Uses print CSS to fit a single Letter/A4 sheet. */
export function PrintView({ id }: { id: string }) {
  const { data } = useVentures();
  const trip = data.trips.find((t) => t.id === id);
  if (!trip) {
    return (
      <div className="page narrow">
        <h1>Venture not found</h1>
        <a className="btn" href={href({ page: 'trips' })}>Back to Ventures</a>
      </div>
    );
  }
  const s = summarize(trip);
  const d = chosenDate(trip);
  const it = buildItinerary(trip);
  const cur = trip.currency;
  const selected = trip.candidates.filter((c) => c.status === 'selected');
  const byCat = (cat: Candidate['category']) => selected.filter((c) => c.category === cat);
  const whenOf = (c: Candidate) => {
    const entry = trip.decisions?.find((e) => e.id === c.decisionId);
    return entry ? entryWhen({ ...entry, chosen: c }) : c.time;
  };
  const est = (c: { priceStatus: string } | { status: string }) => ('priceStatus' in c ? c.priceStatus : c.status) !== 'verified';
  const transfers = s.lines.filter(l => !l.candidateId && (l.category === 'flights' || l.key.startsWith('move-')));
  const travel = [...byCat('flights'), ...byCat('transport')];
  const unplaced = selected.filter(c => !['lodging', 'flights', 'transport'].includes(c.category)
    && (!it || c.day === null || c.day >= it.days.length));

  return (
    <div className="print-page">
      <div className="print-toolbar no-print">
        <a className="crumb" href={href({ page: 'trip', id: trip.id, tab: 'plan' })}>
          <ChevronLeft size={16} aria-hidden />Back to Plan Board
        </a>
        <button type="button" className="btn btn-primary btn-small" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>

      <article className="sheet">
        <header className="sheet-head">
          <div>
            <p className="sheet-brand" role="img" aria-label="ifcancan" dangerouslySetInnerHTML={{ __html: slideMarkSvg() }} />
            <h1>{trip.name}</h1>
            <p>
              {trip.destination && trip.destination !== trip.name ? trip.destination + ' · ' : ''}
              {d && (
                <>
                  {formatDate(d.start, { weekday: 'short', month: 'short', day: 'numeric' })}
                  {d.end !== d.start && ` – ${formatDate(d.end, { month: 'short', day: 'numeric', year: 'numeric' })}`}
                  {d.startTime && ` · ${formatLocalTime(d.startTime)}`}
                  {d.endTime && `–${formatLocalTime(d.endTime)}`}
                  {(d.startTime || d.endTime) && ` ${zoneAbbreviation(ventureTimeZone(trip), `${d.start}T${d.startTime || d.endTime}`)}`}
                  {endsNextDay(d) && NEXT_DAY_SUFFIX}
                  {s.shape.nights > 0 && ` · ${s.shape.nights} nights`}
                </>
              )}
              {d && ' · '}
              {s.shape.people} people
            </p>
          </div>
          <div className={`sheet-remaining ${s.remaining !== null && s.remaining < 0 ? 'over' : ''}`}>
            <span>{s.remaining === null ? 'Tracked spend' : s.remaining < 0 ? 'Over budget' : 'Remaining'}</span>
            <strong>
              <Money amount={s.remaining === null ? s.committed : Math.abs(s.remaining)} currency={cur} />
            </strong>
            <span>{s.budget === null ? 'No budget target' : <>of <Money amount={s.budget} currency={cur} /></>}</span>
          </div>
        </header>

        {trip.briefShared && trip.answers.purpose?.trim() && <p className="sheet-highlights">{trip.answers.purpose}</p>}

        {!!trip.gear?.length && <section>
          <h2>What to bring</h2>
          <ul>{trip.gear.map(i => <li key={i.id}>{i.name} · {i.kind === 'personal'
            ? i.quantity + ' per person' : claimed(i) + ' of ' + i.quantity + ' claimed'}</li>)}</ul>
        </section>}
        <div className="sheet-cols">
          <section>
            <h2>Budget</h2>
            <table className="sheet-table">
              <tbody>
                {CATEGORIES.filter((c) => s.byCategory[c.id] > 0).map((c) => (
                  <tr key={c.id}>
                    <td>{c.label}</td>
                    <td className="num">
                      <Money amount={s.byCategory[c.id]} currency={cur} />
                    </td>
                  </tr>
                ))}
                <tr>
                  <td>Cushion ({trip.contingencyPct}%)</td>
                  <td className="num">
                    <Money amount={s.contingency} currency={cur} />
                  </td>
                </tr>
                <tr className="total">
                  <td>Projected total</td>
                  <td className="num">
                    <Money amount={s.committed + s.contingency} currency={cur} />
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="sheet-note">
              Verified <Money amount={s.verified} currency={cur} /> · Estimated <Money amount={s.estimated} currency={cur} /> (marked ≈)
            </p>

            {byCat('lodging').length > 0 && <>
              <h2>Stay</h2>
              <ul className="sheet-list">
                {byCat('lodging').map(c => <Line key={c.id} c={c} cost={candidateCost(c, s.shape)} cur={cur} est={est(c)} />)}
              </ul>
            </>}
            {(travel.length > 0 || transfers.length > 0) && <>
              <h2>Getting there &amp; around</h2>
              <ul className="sheet-list">
                {transfers.map(l => <li key={l.key}>{l.label}
                  <span className="num">{l.status !== 'verified' && '≈ '}<Money amount={l.amount} currency={cur} /></span>
                </li>)}
                {travel.map(c => <Line key={c.id} c={c} cost={candidateCost(c, s.shape)} cur={cur} est={est(c)} />)}
              </ul>
            </>}
          </section>

          <section>
            <h2>Day by day</h2>
            {!it ? (
              <p className="sheet-note">Choose dates to see the day-by-day plan.</p>
            ) : (
              <ol className="sheet-days">
                {it.days.map((day) => (
                  <li key={day.index}>
                    <div className="sheet-day-head">
                      <b>{formatDate(day.date, { weekday: 'short', month: 'short', day: 'numeric' })}</b>
                      {day.lodging && <span> · {day.lodging.name}</span>}
                    </div>
                    {day.legs.filter(l => trip.moves?.[l.key]).map((l) => (
                      <div key={l.key} className="sheet-day-item sheet-leg">
                        {l.kind === 'arrive' ? `Arrive → ${l.to}` : l.kind === 'depart' ? `${l.from} → airport` : `Move ${l.from} → ${l.to}`}
                        {l.move.mode && ` by ${l.move.mode}`}
                        {l.move.hours !== null && ` (~${l.move.hours} h)`}
                        {l.kind === 'move' && ` · out by ${l.move.checkout}`}
                      </div>
                    ))}
                    {byPart(day.items.filter(c => !travel.includes(c)), whenOf).flatMap(g => g.items).map((c) => (
                      <div key={c.id} className="sheet-day-item">
                        {whenOf(c) && formatWhen(whenOf(c)!) + ' · '}{c.name}{c.booked && ' · Booked'}
                        {c.location && <span className="muted"> ({c.location})</span>}
                      </div>
                    ))}
                    {day.note && <div className="sheet-day-note">{day.note}</div>}
                    {day.items.length === 0 && day.legs.length === 0 && !day.note && (
                      <div className="sheet-day-note">No plans yet</div>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {unplaced.length > 0 && <>
              <h2>Also planned</h2>
              <ul className="sheet-list">
                {unplaced.map(c => <Line key={c.id} c={c} cost={candidateCost(c, s.shape)} cur={cur} est={est(c)} />)}
              </ul>
            </>}
          </section>
        </div>
        <footer className="sheet-foot">
          ≈ = estimated price · Prepared {new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
        </footer>
      </article>
    </div>
  );
}

function Line({ c, cost, cur, est }: { c: Candidate; cost: number; cur: string; est: boolean }) {
  return (
    <li>
      <span>
        {c.time && formatLocalTime(c.time) + ' · '}{c.name}{c.booked && ' · Booked'}
        {c.location && <span className="muted"> · {c.location}</span>}
      </span>
      {cost > 0 && <span className="num">
        {est && '≈ '}
        <Money amount={cost} currency={cur} />
      </span>}
    </li>
  );
}
