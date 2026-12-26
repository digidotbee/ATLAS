import { legLabel, legTimeline, type TravelLeg } from '../domain/moves';
import type { Move } from '../domain/types';
import { Details } from './Reveal';
import { Field, Money, NumberInput, PriceBadge } from './common';

export function LegPanel({ leg, currency, people, onChange }: { leg: TravelLeg; currency: string; people: number; onChange: (p: Partial<Move>) => void }) {
  const m = leg.move;
  return (
    <div className="leg">
      <div className="leg-head">
        <strong>⇄ {legLabel(leg)}</strong>
        <span className="leg-cost">
          {leg.cost === null ? <span className="warn-text small">costs not entered</span> : <Money amount={leg.cost} currency={currency} />}
          <PriceBadge status={m.priceStatus} onToggle={() => onChange({ priceStatus: m.priceStatus === 'verified' ? 'estimated' : 'verified' })} />
        </span>
      </div>
      <ol className="leg-steps">
        {legTimeline(leg).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <Details summary={`Edit travel time & costs (per person × ${people})`}>
        <div className="grid-4">
          <Field label="Ride">
            <input value={m.mode} onChange={(e) => onChange({ mode: e.target.value })} placeholder="e.g. Shinkansen" />
          </Field>
          <Field label="Ride fare">
            <NumberInput value={m.ridePerPerson} onChange={(v) => onChange({ ridePerPerson: v })} aria-label="Ride fare per person" />
          </Field>
          <Field label="Taxi / bus / subway">
            <NumberInput value={m.localPerPerson} onChange={(v) => onChange({ localPerPerson: v })} aria-label="Local transfer per person" />
          </Field>
          <Field label="Food on the way">
            <NumberInput value={m.mealPerPerson} onChange={(v) => onChange({ mealPerPerson: v })} aria-label="Meal per person" />
          </Field>
        </div>
        <div className="grid-4">
          <Field label="Door to door (hours)" hint="Packing, station, ride, transfer">
            <NumberInput value={m.hours} step={0.5} onChange={(v) => onChange({ hours: v })} aria-label="Hours door to door" />
          </Field>
          {leg.kind !== 'arrive' && (
            <Field label="Check out by">
              <input type="time" value={m.checkout} onChange={(e) => onChange({ checkout: e.target.value })} />
            </Field>
          )}
          {leg.kind !== 'depart' && (
            <Field label="Check in from">
              <input type="time" value={m.checkin} onChange={(e) => onChange({ checkin: e.target.value })} />
            </Field>
          )}
          <Field label="Notes">
            <input value={m.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Seat reservations, luggage…" />
          </Field>
        </div>
      </Details>
      {m.notes && <p className="small muted">{m.notes}</p>}
    </div>
  );
}
