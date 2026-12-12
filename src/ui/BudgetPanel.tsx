import { budgetBasisOf, chosenDate, summarize, type BudgetSummary } from '../domain/budget';
import { CATEGORIES, type Trip } from '../domain/types';
import { formatDate, Money } from './common';
import { href } from './router';

/** Stacked bar: verified, estimated, contingency, remaining. */
export function BudgetMeter({ summary: s, currency, compact }: { summary: BudgetSummary; currency: string; compact?: boolean }) {
  const total = Math.max(s.budget ?? 0, s.committed + s.contingency, 1);
  const pct = (n: number) => `${Math.max(0, (n / total) * 100)}%`;
  const over = s.remaining !== null && s.remaining < 0;
  return (
    <div
      className={`meter ${compact ? 'meter-compact' : ''}`}
      role="img"
      aria-label={s.budget === null ? `No budget target; ${s.committed} tracked spend` : `Budget: ${s.committed} committed, ${s.remaining} remaining`}
    >
      <div className="meter-bar">
        <span className="seg seg-verified" style={{ width: pct(s.verified) }} />
        <span className="seg seg-estimated" style={{ width: pct(s.estimated) }} />
        <span className="seg seg-contingency" style={{ width: pct(s.contingency) }} />
      </div>
      {!compact && (
        <ul className="meter-legend">
          <li>
            <i className="dot seg-verified" /> Verified <Money amount={s.verified} currency={currency} />
          </li>
          <li>
            <i className="dot seg-estimated" /> Estimated <Money amount={s.estimated} currency={currency} />
          </li>
          <li>
            <i className="dot seg-contingency" /> Cushion <Money amount={s.contingency} currency={currency} />
          </li>
          <li className={over ? 'over' : ''}>
            <i className="dot seg-free" />{' '}
            {s.remaining === null ? (
              'No budget target'
            ) : (
              <>
                {over ? 'Over by' : 'Left'} <Money amount={Math.abs(s.remaining)} currency={currency} />
              </>
            )}
          </li>
        </ul>
      )}
    </div>
  );
}

export function BudgetPanel({ trip }: { trip: Trip }) {
  const s = summarize(trip);
  if (!chosenDate(trip)) {
    const av = trip.availability;
    return (
      <aside className="budget-panel card" aria-label="Budget">
        <p className="eyebrow">Budget</p>
        <div className="budget-big">
          {trip.budgetTotal === null ? 'No target set' : <Money amount={trip.budgetTotal} currency={trip.currency} />}
          {trip.budgetTotal !== null && (
            <span>
              {budgetBasisOf(trip) === 'perPerson' && trip.budgetPerPerson != null ? (
                <>total · <Money amount={trip.budgetPerPerson} currency={trip.currency} /> per person</>
              ) : (
                'total, everything included'
              )}
            </span>
          )}
        </div>
        <p className="muted small">
          {s.shape.people} {s.shape.people === 1 ? 'person' : 'people'}
          {trip.budgetTotal !== null && ` · ${trip.contingencyPct}% cushion`}
          {av && (
            <>
              <br />
              Available {formatDate(av.earliestDeparture)} – {formatDate(av.latestReturn, { month: 'short', day: 'numeric', year: 'numeric' })}
            </>
          )}
        </p>
        <p className="small">
          {s.committed > 0 && <><Money amount={s.committed} currency={trip.currency} /> tracked so far. </>}
          <a href={href({ page: 'trip', id: trip.id, tab: 'dates' })}>Review dates</a> to calculate any daily or nightly rates.
        </p>
      </aside>
    );
  }
  const over = s.remaining !== null && s.remaining < 0;
  return (
    <aside className="budget-panel card" aria-label="Budget">
      <p className="eyebrow">Budget</p>
      <div className={`budget-big ${over ? 'over' : ''}`}>
        {s.remaining === null ? <Money amount={s.committed} currency={trip.currency} /> : <Money amount={s.remaining} currency={trip.currency} />}
        <span>{s.remaining === null ? 'tracked spend · no target' : over ? 'over budget' : 'left to plan'}</span>
      </div>
      <p className="muted small">
        {s.budget === null ? 'No budget target' : <>of <Money amount={s.budget} currency={trip.currency} /></>}
        {s.budget !== null && budgetBasisOf(trip) === 'perPerson' && trip.budgetPerPerson != null && (
          <> (<Money amount={trip.budgetPerPerson} currency={trip.currency} /> per person)</>
        )}{' '}
        · {s.shape.people} people{s.shape.nights > 0 && ` · ${s.shape.nights} nights`}
      </p>
      <BudgetMeter summary={s} currency={trip.currency} />
      <table className="budget-table">
        <tbody>
          {CATEGORIES.map((c) =>
            s.byCategory[c.id] > 0 ? (
              <tr key={c.id}>
                <th>
                  <span className="cat-icon">{c.icon}</span> {c.label}
                </th>
                <td>
                  <Money amount={s.byCategory[c.id]} currency={trip.currency} />
                </td>
              </tr>
            ) : null,
          )}
          {s.budget !== null && (
            <tr className="subtle">
              <th>Cushion ({trip.contingencyPct}%)</th>
              <td>
                <Money amount={s.contingency} currency={trip.currency} />
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {s.consideringTotal > 0 && (
        <p className="small muted">
          Still considering: <Money amount={s.consideringTotal} currency={trip.currency} /> if you took everything.
        </p>
      )}
      {s.warnings.map((w) => (
        <p key={w} className="small warn-text">
          {w}
        </p>
      ))}
    </aside>
  );
}
