import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { fakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { InviteCrew } from './InviteCrew';

let saved: Trip | null = null;
function Harness({ start }: { start: Trip }) {
  const [trip, setTrip] = useState(start);
  saved = trip;
  return <InviteCrew trip={trip} update={(fn) => setTrip((t) => fn(t))} />;
}

afterEach(() => {
  cleanup();
  saved = null;
});

describe('Invite your Crew', () => {
  it('LAUNCH-04 asks for Max crew opt-ins, separate from the planning headcount', () => {
    const trip = createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] });
    render(<StoreProvider repo={fakeRepo()}><Harness start={trip} /></StoreProvider>);
    expect(screen.queryByText(/can opt in/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Invite your Crew' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Max crew opt-ins' }), { target: { value: '6' } });
    expect(saved?.maxCrewOptIns).toBe(6);
    expect(saved?.travelers).toEqual({ adults: 4, children: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Invite your Crew' }));
    expect(screen.getByText('Up to 6 people can opt in.')).toBeTruthy();
  });
});
