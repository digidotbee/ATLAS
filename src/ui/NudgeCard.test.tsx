import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider, useStoreActions } from '../state/store';
import { TripView } from './TripView';

let launch: ((trip: Trip) => Promise<void>) | null = null;
function Board({ id }: { id: string }) {
  launch = useStoreActions().launchTrip;
  return <TripView id={id} tab="plan" />;
}

function cabin(patch: Partial<Trip> = {}): Trip {
  const trip = createTrip({
    name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD', budgetTotal: null, adults: 1, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2027-01-15', end: '2027-01-17', flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates: true }],
  });
  return { ...trip, chosenDateId: trip.dateOptions[0].id, groupToken: 'g1', maxCrewOptIns: 8, cardTheme: 'storm', rsvpBy: '2026-12-28T23:59', ...patch };
}

async function open(trip: Trip, names = ['Sam', 'Priya']) {
  const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
  repo.rosters.set(trip.id, names.map((name) => ({ id: name, name, loggedIn: false, photoUrl: null, answered: true, days: [], rsvp: null })));
  const view = render(<StoreProvider repo={repo}><Board id={trip.id} /></StoreProvider>);
  await act(async () => {});
  await act(() => launch!(trip));
  return { ...view, repo };
}
const title = () => screen.queryByRole('heading', { name: 'Sam and Priya haven’t confirmed' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-27T20:00:00Z'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(window, 'matchMedia');
});

describe('NudgeCard', () => {
  it('CREW-12: Send a reminder offers fixed messages and shares the chosen one with the group link, to no one in particular', async () => {
    const share = vi.fn(async (_: ShareData) => {});
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: (q: string) => ({ matches: q === '(pointer: coarse)', addEventListener() {}, removeEventListener() {} }) });
    const { repo } = await open(cabin());
    await waitFor(() => expect(title()).toBeTruthy());
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send a reminder' }));
    expect(repo.calls.filter((c) => c.startsWith('recordTap'))).toEqual(['recordTap g1 reminder_tapped']);
    fireEvent.click(screen.getByRole('radio', { name: 'Last call for Cabin weekend. RSVP by Mon, Dec 28.' }));
    fireEvent.click(document.querySelector<HTMLButtonElement>('.nudge .btn-primary')!);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const sent = JSON.stringify(share.mock.calls[0][0]);
    expect(sent).toContain('Last call for Cabin weekend. RSVP by Mon, Dec 28.');
    expect(sent).toContain('/invite/g1');
    expect(sent).not.toMatch(/Sam|Priya/);
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }));
    await waitFor(() => expect(title()).toBeNull());
  });

  it('CREW-12: Not now puts it away on this device, and a new deadline brings it back', async () => {
    const trip = cabin();
    const first = await open(trip);
    await waitFor(() => expect(title()).toBeTruthy());
    // One main button at a time: inviting steps back while the nudge shows.
    expect(document.querySelectorAll('.board-cover .btn-primary')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(title()).toBeNull());
    first.unmount();
    const again = await open(trip);
    await waitFor(() => expect(screen.getByText('2 of 8 spots filled')).toBeTruthy());
    expect(title()).toBeNull();
    again.unmount();
    await open({ ...trip, rsvpBy: '2026-12-29T12:00' });
    await waitFor(() => expect(title()).toBeTruthy());
  });
});
