import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTrip } from '../domain/factory';
import { proposalAvailability } from '../domain/proposal';
import type { Trip } from '../domain/types';
import { ProposalEditor } from './ProposalEditor';

function launched(lengthNights: number | null): Trip {
  const trip = createTrip({ name: 'Doomsday Christmas', destination: 'Home', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 2, children: 0, flexibility: '', dateOptions: [] });
  trip.availability = proposalAvailability({ ranges: [{ start: '2031-06-02', end: '2031-06-06' }], struck: [] }, lengthNights, '2031-05-20T18:00');
  return trip;
}

let saved: Trip | null = null;
function Harness({ start }: { start: Trip }) {
  const [trip, setTrip] = useState(start);
  saved = trip;
  return <ProposalEditor trip={trip} update={(fn) => setTrip((t) => fn(t))} />;
}

const day = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label},`) });

// The calendar stacks every month from today to the proposal, so with today's real date a 2031
// proposal draws about 55 months and each tap redraws them, which ran past Vitest's 5-second limit
// on CI. Only Date is faked, to a month before the proposal; React's timers stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2031-05-01T12:00:00Z'));
});

afterEach(() => {
  cleanup();
  saved = null;
  vi.useRealTimers();
});

describe('Changing proposed dates after launch', () => {
  it('LAUNCH-03 the Planner changes the length and proposed dates from Review dates', () => {
    render(<Harness start={launched(null)} />);
    expect(screen.getByText(/Proposed dates · Mon, Jun 2 – Fri, Jun 6/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Change proposed dates' }));
    fireEvent.click(screen.getByRole('button', { name: 'One day or evening' }));
    fireEvent.click(day('Wednesday, June 4, 2031'));
    fireEvent.click(day('Sunday, June 8, 2031'));
    fireEvent.click(day('Tuesday, June 10, 2031'));
    fireEvent.click(screen.getByRole('button', { name: 'Save proposed dates' }));
    expect(saved?.availability?.lengthNights).toBe(0);
    expect(saved?.availability?.proposedRanges).toEqual([
      { start: '2031-06-02', end: '2031-06-06' },
      { start: '2031-06-08', end: '2031-06-10' },
    ]);
    expect(saved?.availability?.struckDays).toEqual(['2031-06-04']);
    expect(saved?.availability?.optInBy).toBe('2031-05-20T18:00');
    expect(screen.getByText(/One day or evening · Mon, Jun 2 – Tue, Jun 3 · Thu, Jun 5 – Fri, Jun 6 · Sun, Jun 8 – Tue, Jun 10/)).toBeTruthy();
  });

  it('LAUNCH-03 a change that breaks the rules is not saved, and Cancel keeps the saved dates', () => {
    render(<Harness start={launched(null)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Change proposed dates' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nights' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Number of nights' }), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save proposed dates' }));
    expect(screen.getByText('For 6 nights, propose at least 7 days in a row.')).toBeTruthy();
    expect(saved?.availability?.lengthNights).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Change proposed dates' })).toBeTruthy();
    expect(saved?.availability?.proposedRanges).toEqual([{ start: '2031-06-02', end: '2031-06-06' }]);
  });
});
