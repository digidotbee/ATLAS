import { useState } from 'react';
import { ChevronDown, ChevronRight, SlidersHorizontal, UsersRound, Wallet } from 'lucide-react';
import { budgetTargetLabel, formatMoney } from '../domain/budgetDisplay';
import {
  budgetBasisOf,
  enteredBudget,
  setBudgetAmount,
  setBudgetBasis,
  travelerCount,
} from '../domain/budget';
import type { Trip } from '../domain/types';
import { Field, NumberInput } from './common';
import { Reveal } from './Reveal';
import { href } from './router';
import type { TabProps } from './TripView';

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

/**
 * The way into the Budget view (BUDGET-01), on the Plan Board and in **Edit Venture**: the target as
 * entered, such as "$150 per person" or "$600 total", or "+Set budget" when none is set.
 */
export function BudgetPill({ trip }: { trip: Trip }) {
  const label = budgetTargetLabel(trip);
  return (
    <a className="list-row" href={href({ page: 'trip', id: trip.id, tab: 'budget' })}
      aria-label={label === null ? 'Set budget' : `Budget: ${label}`}>
      <Wallet size={18} aria-hidden />{label ?? '+Set budget'}<ChevronRight size={18} aria-hidden />
    </a>
  );
}

/** Budget view: set or edit the target and see the planning headcount it uses (BUDGET-01, BUDGET-03). */
export function BudgetTab({ trip, update }: TabProps) {
  const [more, setMore] = useState(false);
  const basis = budgetBasisOf(trip);
  const count = travelerCount(trip);
  const perPerson = basis === 'perPerson';
  const groupHint = perPerson
    ? trip.budgetTotal === null
      ? 'Group target appears once you enter an amount'
      : `${formatMoney(trip.budgetTotal, trip.currency, 2)} for ${people(count)} · follows the headcount`
    : undefined;

  return (
    <div className="stack budget-view">
      <h2>Budget</h2>
      <div className="segmented" role="group" aria-label="Budget type">
        <button type="button" className={perPerson ? '' : 'on'} aria-pressed={!perPerson} onClick={() => update((t) => setBudgetBasis(t, 'total'))}>
          Total
        </button>
        <button type="button" className={perPerson ? 'on' : ''} aria-pressed={perPerson} onClick={() => update((t) => setBudgetBasis(t, 'perPerson'))}>
          Per person
        </button>
      </div>
      <Field label={perPerson ? 'Budget per person' : 'Total budget'} hint={groupHint}>
        <NumberInput
          value={enteredBudget(trip)}
          onChange={(v) => update((t) => setBudgetAmount(t, v))}
          step={perPerson ? 10 : 100}
          aria-label={perPerson ? 'Budget per person' : 'Total budget'}
          placeholder="No target set"
        />
      </Field>
      <div className="list-rows">
        <a className="list-row" href={href({ page: 'trip', id: trip.id, tab: 'setup' })} aria-label={`Change planning headcount · ${people(count)}`}>
          <UsersRound size={18} aria-hidden /><span>{people(count)}</span><ChevronRight size={18} aria-hidden />
        </a>
        <div>
          <button type="button" className="list-row" aria-expanded={more} aria-controls="budget-more" onClick={() => setMore(!more)}>
            <SlidersHorizontal size={18} aria-hidden />Currency and cushion<small>{trip.currency} · {trip.contingencyPct}%</small><ChevronDown size={18} aria-hidden />
          </button>
          <Reveal id="budget-more" open={more}>
            <div className="grid-2 budget-more">
              <Field label="Currency" hint="3-letter code">
                <input value={trip.currency} maxLength={3} onChange={(e) => update((t) => ({ ...t, currency: e.target.value.toUpperCase() }))} />
              </Field>
              <Field label="Cushion for surprises (%)" hint="Held back from what’s left to plan">
                <NumberInput value={trip.contingencyPct} onChange={(v) => update((t) => ({ ...t, contingencyPct: Math.min(50, v ?? 0) }))} aria-label="Contingency percent" />
              </Field>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
