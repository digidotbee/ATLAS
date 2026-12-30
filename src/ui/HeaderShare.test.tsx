import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import type { CrewMember } from '../cloud/crew';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider, useStoreActions, useVentures } from '../state/store';
import { HeaderShare } from './HeaderShare';
import { PlanBoard } from './PlanBoard';

let launch: ((trip: Trip) => Promise<void>) | null = null;
let current: (id: string) => Trip | undefined = () => undefined;
function Screen({ id, board }: { id: string; board: boolean }) {
  const { launchTrip } = useStoreActions();
  const { data } = useVentures();
  launch = launchTrip;
  current = (tripId) => data.trips.find((t) => t.id === tripId);
  const trip = current(id);
  return <><HeaderShare id={id} />{board && trip && <PlanBoard trip={trip} update={() => {}} editing={false} />}</>;
}
const party = (patch: Partial<Trip> = {}): Trip => ({
  ...createTrip({ name: 'Game night', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] }),
  groupToken: 'g1', maxCrewOptIns: 6,
  availability: {
    earliestDeparture: '2027-01-05', latestReturn: '2027-01-07', preferredRanges: [], excludedRanges: [],
    proposedRanges: [{ start: '2027-01-05', end: '2027-01-07' }], struckDays: [], lengthNights: 0, optInBy: '2026-12-30T18:00',
  },
  ...patch,
});
const member = (name: string, days: string[]): CrewMember => ({ id: name, name, loggedIn: false, photoUrl: null, answered: true, days, rsvp: null });

async function show(trip: Trip, members: CrewMember[] = [], board = false) {
  const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
  repo.rosters.set(trip.id, members);
  render(<StoreProvider repo={repo}><Screen id={trip.id} board={board} /></StoreProvider>);
  await act(async () => {});
  await act(() => launch!(trip));
  return repo;
}
const writeText = vi.fn(() => Promise.resolve());

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  writeText.mockClear();
  localStorage.clear();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('Share in the header (LAUNCH-06)', () => {
  it('LAUNCH-06 shares the group link from the Venture header, and Escape closes its menu', async () => {
    await show(party());
    fireEvent.click(await screen.findByRole('button', { name: 'Share with your Crew' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy invite' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite/g1`));
    expect(await screen.findByText('Invite copied. Paste it into your group chat.')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Copy invite' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Share with your Crew' }));
  });

  it('LAUNCH-06 waits until Invite your Crew has set the link up', async () => {
    await show(party({ maxCrewOptIns: undefined }));
    expect(screen.queryByRole('button', { name: 'Share with your Crew' })).toBeNull();
  });

  it('DATE-03 sends the change message while new dates are waiting, then nothing is left to share', async () => {
    const trip = party({ unsharedChange: { kind: 'proposed', snoozed: true } });
    await show(trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Share with your Crew' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy invite' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(
      `Game night has new dates to choose from. Pick the ones that work for you by Wed, Dec 30.\n${window.location.origin}/invite/g1`));
    await waitFor(() => expect(current(trip.id)!.unsharedChange).toBeUndefined());
  });
});

describe('The way to Who and Edit Venture (CREW-05)', () => {
  it('CREW-05 the spots filled and the headcount are one link to Who', async () => {
    const trip = party({ headcountSet: true });
    await show(trip, [member('Ana', [])], true);
    const link = await screen.findByRole('link', { name: '1 of 6 spots filled · 4 people, see who' });
    expect(link.getAttribute('href')).toContain(`/ventures/${trip.id}/who`);
    expect(link.textContent).toBe('1 of 6 spots filled · 4 people');
    expect(screen.getAllByRole('link', { name: /see who/ })).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Who' })).toBeNull();
  });

  it('CREW-05 the spots filled open Who before a headcount is set', async () => {
    const trip = party();
    await show(trip, [member('Ana', [])], true);
    const link = await screen.findByRole('link', { name: '1 of 6 spots filled, see who' });
    expect(link.getAttribute('href')).toContain(`/ventures/${trip.id}/who`);
  });

  it('LAUNCH-04 Edit Venture appears once, beside Invite your Crew, even before the link is set up', async () => {
    const trip = party({ maxCrewOptIns: undefined, headcountSet: true });
    await show(trip, [], true);
    const edit = await screen.findByRole('link', { name: 'Edit Venture' });
    const row = screen.getByRole('button', { name: 'Invite your Crew' }).closest('.invite-head');
    expect(row?.contains(edit)).toBe(true);
    const menu = screen.getByRole('button', { name: 'Actions for Game night' });
    expect(menu.parentElement?.parentElement).toBe(edit.parentElement);
    expect(edit.querySelector('svg')).toBeTruthy();
    // No link to Who yet: there is no Crew to see.
    expect(screen.queryByRole('link', { name: /see who/ })).toBeNull();
    expect(screen.getByText('4 people')).toBeTruthy();
  });
});

describe('The leading date on the Plan Board (DATE-01)', () => {
  it('DATE-01 names the day most people can make and opens Review dates', async () => {
    const trip = party();
    await show(trip, [member('Ana', ['2027-01-05', '2027-01-06']), member('Ben', ['2027-01-06']), member('Cy', ['2027-01-06'])], true);
    const link = await screen.findByRole('link', { name: 'Wed, Jan 6 works for all 3' });
    expect(link.getAttribute('href')).toContain(`/ventures/${trip.id}/dates`);
  });

  it('DATE-01 stays quiet until someone can make a day', async () => {
    await show(party(), [member('Ana', [])], true);
    await screen.findByText(/1 of 6 spots filled/);
    expect(screen.queryByRole('link', { name: /works for/ })).toBeNull();
  });
});
