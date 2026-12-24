import { budgetBasisOf, enteredBudget, travelerCount } from './budget';
import type { Trip } from './types';

/**
 * Who a Venture card or the board cover counts (Dot, December 17, 2026): **N of M spots filled**
 * once the group link has a limit, and the planning headcount only after the Planner sets it.
 * `spots` is null when the count isn't known (a browser-only Venture, or still loading).
 */
export function peopleParts(trip: Trip, spots: number | null): string[] {
  const parts: string[] = [];
  if (trip.maxCrewOptIns && spots !== null) parts.push(`${spots} of ${trip.maxCrewOptIns} spots filled`);
  if (trip.headcountSet || trip.planningHeadcount !== undefined) {
    const n = travelerCount(trip);
    parts.push(`${n} ${n === 1 ? 'person' : 'people'}`);
  }
  return parts;
}

/** The same count as one line, for Venture cards. */
export function peopleLine(trip: Trip, spots: number | null): string {
  return peopleParts(trip, spots).join(' · ');
}

/**
 * The Budget pill (BUDGET-01): the target as the Planner entered it, such as "$150 per person"
 * or "$600 total". null when no target is set, which the pill shows as "+Set budget".
 */
export function budgetTargetLabel(trip: Trip): string | null {
  const amount = enteredBudget(trip);
  if (amount === null) return null;
  return `${formatMoney(amount, trip.currency, 2)} ${budgetBasisOf(trip) === 'perPerson' ? 'per person' : 'total'}`;
}

export function formatMoney(amount: number, currency: string, maximumFractionDigits = 0): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : maximumFractionDigits,
    }).format(amount);
  } catch {
    // Unknown currency code typed by the user: show the code explicitly rather than guessing a symbol.
    const value = maximumFractionDigits === 0 ? Math.round(amount) : amount;
    return `${currency} ${value.toLocaleString(undefined, { maximumFractionDigits })}`;
  }
}
