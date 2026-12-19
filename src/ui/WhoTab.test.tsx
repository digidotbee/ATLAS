import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider } from '../state/store';
import { WhoTab } from './WhoTab';
import { DayCounts } from './CrewCalendar';
import { countsByDay, daysOfRuns } from '../domain/crewAnswer';

let saved: Trip | null = null;
function Harness({ start }: { start: Trip }) {
  const [trip, setTrip] = useState(start);
  saved = trip;
  return <WhoTab trip={trip} update={(fn) => setTrip((t) => fn(t))} />;
}

const weekend = (): Trip => ({
  ...createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] }),
  maxCrewOptIns: 3,
  groupToken: 'g1',
  availability: { earliestDeparture: '2027-06-04', latestReturn: '2027-06-06', preferredRanges: [], excludedRanges: [], proposedRanges: [{ start: '2027-06-04', end: '2027-06-06' }], struckDays: [], lengthNights: 2 },
});

function withCrew(trip: Trip): FakeRepo {
  const repo = fakeRepo();
  repo.rosters.set(trip.id, [
    { id: 'm2', name: 'Cora Bell', loggedIn: true, photoUrl: 'https://storage.example/c.jpg', answered: true, days: ['2027-06-04', '2027-06-05', '2027-06-06'], rsvp: null },
    { id: 'm1', name: 'Linda', loggedIn: false, photoUrl: null, answered: true, days: ['2027-06-05'], rsvp: null },
  ]);
  return repo;
}
const open = (repo: FakeRepo, trip: Trip) => render(<StoreProvider repo={repo}><Harness start={trip} /></StoreProvider>);

afterEach(() => {
  cleanup();
  saved = null;
});

describe('Who', () => {
  it('DATE-04 shows who is going and who can’t make it, with attendance counted apart from spots', async () => {
    const trip = weekend();
    const repo = fakeRepo();
    repo.rosters.set(trip.id, [
      { id: 'm1', name: 'Linda', loggedIn: false, photoUrl: null, answered: false, days: [], rsvp: 'in' },
      { id: 'm2', name: 'Ben', loggedIn: false, photoUrl: null, answered: false, days: [], rsvp: 'out' },
      { id: 'm3', name: 'Cora', loggedIn: false, photoUrl: null, answered: false, days: [], rsvp: 'in' },
    ]);
    open(repo, trip);
    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.who-answer')?.textContent)).toEqual(['Linda · Going', 'Ben · Can’t make it', 'Cora · Going']);
    expect(screen.getByText('3 of 3 spots filled')).toBeTruthy();
    expect(screen.getByText('2 going · 1 can’t make it')).toBeTruthy();
  });

  it('CREW-05 shows spots filled against Max crew opt-ins, beside the planning headcount', async () => {
    const trip = weekend();
    open(withCrew(trip), trip);
    expect(await screen.findByText('2 of 3 spots filled')).toBeTruthy();
    expect(screen.getByText('Your planning headcount is 4.')).toBeTruthy();
  });

  it('CREW-09 lists each name beside its latest answer, members who logged in first with their photo', async () => {
    const trip = weekend();
    open(withCrew(trip), trip);
    const rows = await screen.findAllByRole('listitem');
    expect(rows[0].textContent).toContain('Cora Bell · Every day works');
    expect(rows[0].querySelector('img')?.getAttribute('src')).toBe('https://storage.example/c.jpg');
    expect(rows[1].textContent).toContain('Linda · Saturday works');
    expect(rows[1].querySelector('img')).toBeNull();
  });

  it('CREW-05 Remove from Crew asks first, then frees the spot', async () => {
    const trip = weekend();
    const repo = withCrew(trip);
    open(repo, trip);
    const linda = (await screen.findAllByRole('listitem'))[1];
    fireEvent.click(within(linda).getByRole('button', { name: 'Remove from Crew' }));
    expect(repo.calls).not.toContain('removeFromCrew m1');
    fireEvent.click(within(linda).getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('1 of 3 spots filled')).toBeTruthy();
    expect(repo.calls).toContain('removeFromCrew m1');
  });

  it('CREW-05 the Planner can raise the limit, but not below the spots filled', async () => {
    const trip = weekend();
    open(withCrew(trip), trip);
    await screen.findByText('2 of 3 spots filled');
    const field = screen.getByRole('spinbutton', { name: 'Max crew opt-ins' });
    fireEvent.change(field, { target: { value: '5' } });
    expect(saved?.maxCrewOptIns).toBe(5);
    fireEvent.change(field, { target: { value: '1' } });
    expect(saved?.maxCrewOptIns).toBe(5);
  });
});

describe('Review dates', () => {
  it('CREW-05 counts per day show how many active members can make each proposed day', () => {
    const runs = [{ start: '2027-06-04', end: '2027-06-06' }];
    render(<DayCounts runs={runs} total={2} counts={countsByDay([['2027-06-05'], ['2027-06-05', '2027-06-06']], daysOfRuns(runs))} />);
    expect(screen.getByRole('img', { name: /June 5, 2027, 2 of 2 can make it/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /June 4, 2027, 0 of 2 can make it/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /June 3, 2027, Not proposed/ })).toBeTruthy();
  });
});
