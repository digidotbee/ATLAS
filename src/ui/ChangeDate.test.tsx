import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider, useStoreActions, useVentures } from '../state/store';
import type { TripTab } from './router';
import { TripView } from './TripView';

let launch: ((trip: Trip) => Promise<void>) | null = null;
let current: (id: string) => Trip | undefined = () => undefined;
function Screen({ id, tab }: { id: string; tab: TripTab }) {
  const { launchTrip } = useStoreActions();
  const { data } = useVentures();
  launch = launchTrip;
  current = (tripId) => data.trips.find((t) => t.id === tripId);
  return <TripView id={id} tab={tab} />;
}

function cabin(patch: Partial<Trip> = {}): Trip {
  const trip = createTrip({
    name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD',
    budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: 'Cabin weekend', start: '2027-01-15', end: '2027-01-17', flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates: true }],
  });
  return { ...trip, chosenDateId: trip.dateOptions[0].id, groupToken: 'g1', maxCrewOptIns: 8, cardTheme: 'storm', rsvpBy: '2026-12-28T23:59', ...patch };
}

async function openBoard(trip: Trip, tab: TripTab = 'plan', crew: { rsvp: 'in' | 'out' | null }[] = [{ rsvp: 'in' }, { rsvp: 'out' }, { rsvp: null }]) {
  const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
  repo.rosters.set(trip.id, crew.map((m, i) => ({ id: `m${i}`, name: `Friend ${i}`, loggedIn: false, photoUrl: null, answered: false, days: [], rsvp: m.rsvp })));
  const view = render(<StoreProvider repo={repo}><Screen id={trip.id} tab={tab} /></StoreProvider>);
  await act(async () => {});
  await act(() => launch!(trip));
  return { repo, view };
}

const day = (label: RegExp) => screen.getByRole('button', { name: label });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-23T20:00:00Z'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  Reflect.deleteProperty(navigator, 'clipboard');
});

async function changeTo22nd(repo: FakeRepo) {
  fireEvent.click(await screen.findByRole('button', { name: 'Change the date' }));
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Change the date' }));
  expect(screen.getByText('Now Fri, Jan 15 – Sun, Jan 17. Pick the new date on the calendar.')).toBeTruthy();
  expect(day(/January 15, 2027 \(current date\)/).className).toContain('was');
  fireEvent.click(day(/January 22, 2027/));
  fireEvent.click(day(/January 24, 2027/));
  return repo;
}

describe('Change the date (D7)', () => {
  it('DATE-03 changes a fixed date in one panel with a new RSVP by, resets every RSVP, then offers Let your Crew know', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip);
    await changeTo22nd(repo);
    expect(screen.getByText('Fri, Jan 22 – Sun, Jan 24')).toBeTruthy();
    expect(screen.getByText('Was Fri, Jan 15 – Sun, Jan 17')).toBeTruthy();
    expect(screen.getByText('2 people have answered. When you save, everyone is asked to RSVP again.')).toBeTruthy();
    // CREW-08 for the new date: seven days from today, within three days of the start.
    expect((screen.getByLabelText(/RSVP by/) as HTMLInputElement).value).toBe('2026-12-30');

    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    const step = await screen.findByRole('heading', { name: 'Let your Crew know' });
    await waitFor(() => expect(document.activeElement).toBe(step));
    const row = repo.rows.get(trip.id)!;
    expect([row.schedule_start_date, row.schedule_end_date]).toEqual(['2027-01-22', '2027-01-24']);
    expect(row.rsvp_by).toBe(new Date('2026-12-31T07:59:00Z').toISOString());
    expect(repo.rosters.get(trip.id)!.map((m) => m.rsvp)).toEqual([null, null, null]);
    expect(screen.getByText('The new date is saved. Your Crew won’t see it until you share it.')).toBeTruthy();
    expect(screen.getByLabelText('Your message').textContent)
      .toBe('Cabin weekend has a new date: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Wed, Dec 30.');
  });

  it('DATE-03 Not now leaves Not shared yet on the board until a share, and the share carries the message with the link', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const trip = cabin();
    const { repo } = await openBoard(trip);
    await changeTo22nd(repo);
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: 'Let your Crew know' })).toBeNull();
    expect(screen.getByText('Not shared yet')).toBeTruthy();
    expect(current(trip.id)!.unsharedChange).toEqual({ kind: 'date', snoozed: true });

    fireEvent.click(screen.getByRole('button', { name: 'Let your Crew know' }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy invite' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(
      `Cabin weekend has a new date: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Wed, Dec 30.\n${window.location.origin}/invite/g1`);
    await waitFor(() => expect(screen.queryByText('Not shared yet')).toBeNull());
    expect(current(trip.id)!.unsharedChange).toBeUndefined();
  });

  it('DATE-03 saving the same date changes nothing and asks nobody again', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Change the date' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    expect(screen.queryByRole('heading', { name: 'Change the date' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Let your Crew know' })).toBeNull();
    expect(repo.rosters.get(trip.id)!.map((m) => m.rsvp)).toEqual(['in', 'out', null]);
  });

  it('DATE-03 a Venture nobody has been sent saves the new date without a share step or RSVP by', async () => {
    const trip = cabin({ cardTheme: undefined });
    const { repo } = await openBoard(trip, 'plan', []);
    await changeTo22nd(repo);
    expect(screen.queryByLabelText(/RSVP by/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    await waitFor(() => expect(repo.rows.get(trip.id)!.schedule_start_date).toBe('2027-01-22'));
    expect(screen.queryByRole('heading', { name: 'Let your Crew know' })).toBeNull();
    expect(current(trip.id)!.rsvpBy).toBeUndefined();
  });

  it('DATE-03 a failed save keeps the panel open and says so', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip);
    await changeTo22nd(repo);
    repo.failNext = true;
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Your change didn’t save. Check your connection and try again.');
    expect(screen.getByRole('heading', { name: 'Change the date' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Let your Crew know' })).toBeNull();
    // Nothing changed: the Venture keeps its date on screen and in the account, and nobody's RSVP resets.
    expect(current(trip.id)!.dateOptions[0].start).toBe('2027-01-15');
    expect(current(trip.id)!.unsharedChange).toBeUndefined();
    expect(repo.rows.get(trip.id)!.schedule_start_date).toBe('2027-01-15');
    expect(repo.rosters.get(trip.id)!.map((m) => m.rsvp)).toEqual(['in', 'out', null]);
    // Trying again from the same panel saves it.
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    expect(await screen.findByRole('heading', { name: 'Let your Crew know' })).toBeTruthy();
    expect(repo.rows.get(trip.id)!.schedule_start_date).toBe('2027-01-22');
  });

  it('DATE-03 Edit Venture opens the same panel, so no date edit skips the reset', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip, 'setup');
    fireEvent.click(await screen.findByRole('button', { name: /^Edit schedule/ }));
    expect(screen.queryByLabelText('Start date')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Change the date/ }));
    await changeTo22ndInPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    await waitFor(() => expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`));
    expect(repo.rosters.get(trip.id)!.map((m) => m.rsvp)).toEqual([null, null, null]);
  });

  it('DATE-03 a Venture that has started can’t change its date', async () => {
    vi.setSystemTime(new Date('2027-01-16T20:00:00Z'));
    const trip = cabin({ rsvpBy: undefined });
    await openBoard(trip);
    await screen.findByRole('link', { name: 'Edit Venture' });
    expect(screen.queryByRole('button', { name: 'Change the date' })).toBeNull();
  });
});

describe('Change the RSVP date', () => {
  const row = () => screen.findByRole('button', { name: /^Change the RSVP date/ });
  const field = () => screen.getByLabelText(/^RSVP by/) as HTMLInputElement;

  it('CREW-08 moves RSVP by alone, keeps every answer, then offers Let your Crew know', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip);
    const button = await row();
    expect(button.textContent).toContain('Mon, Dec 28');
    fireEvent.click(button);
    expect([field().value, field().min, field().max]).toEqual(['2026-12-28', '2026-12-23', '2027-01-12']);
    fireEvent.change(field(), { target: { value: '2027-01-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save RSVP date' }));
    const step = await screen.findByRole('heading', { name: 'Let your Crew know' });
    await waitFor(() => expect(document.activeElement).toBe(step));
    const saved = repo.rows.get(trip.id)!;
    expect([saved.schedule_start_date, saved.rsvp_by]).toEqual(['2027-01-15', '2027-01-03T07:59:00.000Z']);
    expect(repo.rosters.get(trip.id)!.map((m) => m.rsvp)).toEqual(['in', 'out', null]);
    expect(screen.getByLabelText('Your message').textContent).toBe('The RSVP date for Cabin weekend is now Sat, Jan 2. Count you in?');

    // Changed again while that waits: the message carries the newest day.
    fireEvent.click(await row());
    fireEvent.change(field(), { target: { value: '2026-12-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save RSVP date' }));
    await waitFor(() => expect(screen.getByLabelText('Your message').textContent).toContain('now Wed, Dec 30.'));
    expect(document.activeElement).toBe(await row());
  });

  it('CREW-08 refuses a day outside the rules, and a failed save changes nothing', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip);
    fireEvent.click(await row());
    fireEvent.change(field(), { target: { value: '2027-01-14' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save RSVP date' }));
    expect(screen.getByRole('alert').textContent).toBe('Pick a day from Wed, Dec 23 to Tue, Jan 12.');
    fireEvent.change(field(), { target: { value: '2027-01-02' } });
    repo.failNext = true;
    fireEvent.click(screen.getByRole('button', { name: 'Save RSVP date' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Your change didn’t save. Check your connection and try again.');
    expect(current(trip.id)!.rsvpBy).toBe('2026-12-28T23:59');
  });

  it('CREW-08 opens RSVPs again after the day has passed, and says who still needs Let back in', async () => {
    const trip = cabin({ rsvpBy: '2026-12-20T23:59' });
    const { repo } = await openBoard(trip);
    repo.rosters.get(trip.id)![2].lapsed = true;
    cleanup();
    render(<StoreProvider repo={repo}><Screen id={trip.id} tab="plan" /></StoreProvider>);
    fireEvent.click(await row());
    expect(screen.getByText('RSVPs closed Sun, Dec 20. A new day opens them again.')).toBeTruthy();
    expect((await screen.findByText(/^1 person didn’t respond in time/)).textContent).toContain('Let back in on Who');
    fireEvent.change(field(), { target: { value: '2026-12-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save RSVP date' }));
    await waitFor(() => expect(current(trip.id)!.rsvpBy).toBe('2026-12-30T23:59'));
  });

  it('CREW-08 too close to the start to pick a day, saving takes RSVPs until it starts', async () => {
    vi.setSystemTime(new Date('2027-01-14T20:00:00Z'));
    const trip = cabin();
    await openBoard(trip);
    fireEvent.click(await row());
    expect(screen.queryByLabelText(/^RSVP by/)).toBeNull();
    expect(screen.getByText('RSVPs closed Mon, Dec 28. Saving opens them again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save RSVP date' }));
    await waitFor(() => expect(current(trip.id)!.rsvpBy).toBe('2027-01-15T23:59'));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Change the RSVP date/ })).toBeNull());
  });

  it('CREW-08 Change the date saves a new RSVP by on its own, and nobody is asked again', async () => {
    const trip = cabin();
    const { repo } = await openBoard(trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Change the date' }));
    expect(field().value).toBe('2026-12-28');
    fireEvent.change(field(), { target: { value: '2027-01-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    expect(await screen.findByRole('heading', { name: 'Let your Crew know' })).toBeTruthy();
    expect(repo.rows.get(trip.id)!.rsvp_by).toBe('2027-01-03T07:59:00.000Z');
    expect(repo.rosters.get(trip.id)!.map((m) => m.rsvp)).toEqual(['in', 'out', null]);
  });
});

describe('Let your Crew know after new proposed dates', () => {
  function june(): Trip {
    return {
      ...cabin(), chosenDateId: null, dateOptions: [], rsvpBy: undefined,
      availability: {
        earliestDeparture: '2027-06-04', latestReturn: '2027-06-06', preferredRanges: [], excludedRanges: [],
        proposedRanges: [{ start: '2027-06-04', end: '2027-06-06' }], struckDays: [], lengthNights: 2, optInBy: '2026-12-30T18:00',
      },
    };
  }

  it('LAUNCH-03 Save proposed dates returns to the Plan Board, where Let your Crew know waits', async () => {
    const trip = june();
    const { repo, view } = await openBoard(trip, 'dates', [{ rsvp: null }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Change proposed dates' }));
    fireEvent.click(screen.getByRole('button', { name: 'In 3 days' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save proposed dates' }));
    expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`);
    expect(current(trip.id)!.unsharedChange).toEqual({ kind: 'proposed' });
    view.rerender(<StoreProvider repo={repo}><Screen id={trip.id} tab="plan" /></StoreProvider>);
    expect(await screen.findByRole('heading', { name: 'Let your Crew know' })).toBeTruthy();
    expect(screen.getByText('Your new dates are saved. Your Crew won’t see them until you share.')).toBeTruthy();
    expect(screen.getByLabelText('Your message').textContent)
      .toBe('Cabin weekend has new dates to choose from. Pick the ones that work for you by Sat, Dec 26.');
  });

  it('LAUNCH-03 saving the same proposed dates returns to the board without a share step', async () => {
    const trip = june();
    await openBoard(trip, 'dates', [{ rsvp: null }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Change proposed dates' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save proposed dates' }));
    expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`);
    expect(current(trip.id)!.unsharedChange).toBeUndefined();
  });
});

async function changeTo22ndInPanel() {
  expect(screen.getByRole('heading', { name: 'Change the date' })).toBeTruthy();
  fireEvent.click(day(/January 22, 2027/));
  fireEvent.click(day(/January 24, 2027/));
}
