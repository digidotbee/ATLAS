import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider, useStoreActions, useVentures } from '../state/store';
import { PlanBoard } from './PlanBoard';

let launch: (trip: Trip) => Promise<void>;
function Board({ id }: { id: string }) {
  launch = useStoreActions().launchTrip;
  const trip = useVentures().data.trips.find((t) => t.id === id);
  const [, redraw] = useState(0);
  return trip ? <PlanBoard trip={trip} update={() => redraw((n) => n + 1)} editing={false} /> : null;
}

/** A three-day Venture in the Planner's account, with ideas from Kai. */
async function board() {
  const trip = { ...createTrip({ name: 'Dawn Patrol', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 1, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2030-06-14', end: '2030-06-16', flightPerPerson: null, flightStatus: 'estimated', notes: '' }] }), groupToken: 'g1', maxCrewOptIns: 6 };
  const repo = fakeRepo({ id: 'u1', email: 'maya@example.test' });
  repo.helping.set('g1', { venture: trip.id, help: {}, ideas: [
    { id: 'i1', day: 0, when: 'evening', name: 'Bonfire', url: null, by: 'Kai' },
    { id: 'i2', day: 0, when: '09:30', name: 'Kayak', url: 'https://example.test/kayak', by: 'Kai' },
    { id: 'i3', day: null, when: null, name: 'Matching hats', url: null, by: 'Kai' }] });
  repo.rosters.set(trip.id, [{ id: 'm1', name: 'Kai', loggedIn: true, photoUrl: null, answered: true, days: [], rsvp: 'in', help: 'asked' }]);
  render(<StoreProvider repo={repo}><Board id={trip.id} /></StoreProvider>);
  await waitFor(() => expect(repo.calls).toContain('listVentures'));
  await launch(trip);
  return repo;
}
const friday = () => within(screen.getByRole('region', { name: /Friday/ }));
const parts = () => friday().getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

Element.prototype.scrollIntoView = () => {};
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('The Crew’s ideas on the Plan Board', () => {
  it('BOARD-02 / BOARD-06 shows each idea in its day in order, and only Add to the plan decides it', async () => {
    const repo = await board();
    await screen.findByText('Kayak');
    expect(parts()).toEqual(['Kayak', 'Bonfire']);
    expect(screen.getByRole('link', { name: 'Kai wants to help plan' }).getAttribute('href')).toContain('/who');
    expect(within(screen.getByRole('region', { name: 'Whole Venture' })).getByText('Matching hats')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('article', { name: 'Kai’s idea: Kayak' })).getByRole('button', { name: 'Add to the plan' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Kai’s idea: Kayak' })).toBeNull());
    expect(within(screen.getByRole('article', { name: 'Kayak' })).getAllByText('9:30 AM')[0].tagName).toBe('SPAN');
    // An exact time keeps the list whole; a part of the day divides it (Dot, December 28, 2026).
    expect(parts()).toEqual(['Kayak', 'Bonfire']);
    fireEvent.click(within(screen.getByRole('article', { name: 'Kai’s idea: Bonfire' })).getByRole('button', { name: 'Add to the plan' }));
    await waitFor(() => expect(parts()).toEqual(['Morning', 'Kayak', 'Evening', 'Bonfire']));
    expect(repo.calls.some((c) => c.startsWith('setIdeaAside'))).toBe(false);
  });

  it('BOARD-02 Set aside takes an idea off the board, and Undo brings it back', async () => {
    const repo = await board();
    fireEvent.click(within(await screen.findByRole('article', { name: 'Kai’s idea: Bonfire' })).getByRole('button', { name: 'Set aside' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('article', { name: 'Kai’s idea: Bonfire' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(repo.calls.filter((c) => c.startsWith('setIdeaAside'))).toEqual(['setIdeaAside i1 true', 'setIdeaAside i1 false']);
  });

  it('BOARD-06 offers a time as soon as the Planner chooses what to add', async () => {
    await board();
    await screen.findByText('Kayak');
    fireEvent.click(friday().getByRole('button', { name: 'Something to eat' }));
    fireEvent.click(friday().getByRole('button', { name: 'Set a time' }));
    fireEvent.change(friday().getByLabelText('Time'), { target: { value: '07:00' } });
    fireEvent.change(friday().getByLabelText('Your answer'), { target: { value: 'Malasadas' } });
    fireEvent.click(friday().getByRole('button', { name: 'Lock it in' }));
    await waitFor(() => expect(parts()).toEqual(['Malasadas', 'Kayak', 'Bonfire']));
  });
});
