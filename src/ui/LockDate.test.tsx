import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import type { CrewMember, Rsvp } from '../cloud/crew';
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

const weekend = ['2027-01-22', '2027-01-23', '2027-01-24'];
/** Two proposed runs in January 2027 for two nights: Jan 22–24 and Jan 28–29. */
function cabin(patch: Partial<Trip> = {}): Trip {
  return {
    ...createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] }),
    groupToken: 'g1', maxCrewOptIns: 8, cardTheme: 'storm',
    availability: {
      earliestDeparture: '2027-01-22', latestReturn: '2027-01-29', preferredRanges: [], excludedRanges: [],
      proposedRanges: [{ start: '2027-01-22', end: '2027-01-24' }, { start: '2027-01-28', end: '2027-01-29' }],
      struckDays: [], lengthNights: 2, optInBy: '2026-12-30T18:00',
    },
    ...patch,
  };
}
const member = (name: string, days: string[], rsvp: Rsvp | null = null): CrewMember =>
  ({ id: name, name, loggedIn: false, photoUrl: null, answered: true, days, rsvp });
const crew = [member('Ana', weekend), member('Ben', weekend), member('Eli', ['2027-01-23'])];

async function show(trip: Trip, tab: TripTab = 'dates', members = crew) {
  const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
  repo.rosters.set(trip.id, members);
  const view = render(<StoreProvider repo={repo}><Screen id={trip.id} tab={tab} /></StoreProvider>);
  await act(async () => {});
  await act(() => launch!(trip));
  const go = (next: TripTab) => view.rerender(<StoreProvider repo={repo}><Screen id={trip.id} tab={next} /></StoreProvider>);
  return { repo, go };
}

/** The lock panel, opened from the button that names the chosen dates. */
async function openPanel(dates = 'Fri, Jan 22 – Sun, Jan 24') {
  fireEvent.click(await screen.findByRole('button', { name: `Lock ${dates}` }));
  const heading = screen.getByRole('heading', { name: /^Lock (this date|these dates)$/ });
  expect(document.activeElement).toBe(heading);
  return within(heading.closest('form')!);
}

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

describe('Lock the date (DATE-03)', () => {
  it('DATE-03 a tap outside the best three saves the dates and attendance shown for that choice', async () => {
    const trip = cabin();
    trip.availability!.lengthNights = 0;
    const { repo } = await show(trip, 'dates', [...crew, { ...member('Jo', ['2027-01-28']), party: 2 }]);
    await screen.findByRole('button', { name: 'Lock Sat, Jan 23' });
    expect(screen.queryByRole('button', { name: /^Thu, Jan 28/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /January 28, 2027, 2 of 5 can make it/ }));
    expect(screen.getByRole('button', { name: /January 28, 2027/, pressed: true })).toBeTruthy();
    const panel = await openPanel('Thu, Jan 28');
    expect(panel.getByText('2 can make it')).toBeTruthy();
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    await waitFor(() => expect(repo.rows.get(trip.id)).toMatchObject({
      status: 'planning', schedule_start_date: '2027-01-28', schedule_end_date: '2027-01-28',
    }));
  });

  it('DATE-03 locks a best stretch with RSVP by in one save, then the Plan Board leads with Share the date', async () => {
    const trip = cabin();
    const { repo, go } = await show(trip);
    const panel = await openPanel();
    expect(panel.getByText('Fri, Jan 22 – Sun, Jan 24')).toBeTruthy();
    expect(panel.getByText('2 for all 3 days · 1 for Saturday only')).toBeTruthy();
    expect(panel.getByText('Locking closes voting. The 3 people who answered are asked to RSVP. Anyone else with your link can RSVP too, while there are spots.')).toBeTruthy();
    // CREW-08: seven days from today by default, three days before the start at the latest.
    const by = panel.getByLabelText(/^RSVP by/) as HTMLInputElement;
    expect([by.value, by.max]).toEqual(['2026-12-30', '2027-01-19']);

    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    await waitFor(() => expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`));
    const row = repo.rows.get(trip.id)!;
    expect([row.schedule_mode, row.status, row.schedule_start_date, row.schedule_end_date]).toEqual(['decision', 'planning', '2027-01-22', '2027-01-24']);
    expect(row.rsvp_by).toBe('2026-12-31T07:59:00.000Z');

    go('plan');
    // The card itself carries the locked dates: a lock and set-date wording, no longer an open question.
    const card = await screen.findByRole('img', { name: /^Venture card preview: .*Fri, Jan 22 – Sun, Jan 24\. The dates are set\. RSVP by Wed, Dec 30$/ });
    expect(card.textContent).not.toMatch(/Count you in|Respond by|Pick your dates/);
    expect(card.querySelector('path[d^="M7 11V7"]')).toBeTruthy();
    expect(screen.getByText('Not shared yet')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Let your Crew know' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Share the date' })).toHaveLength(1);
    // Anyone new needs the Planner's OK, so the board stops inviting.
    expect(screen.queryByRole('button', { name: 'Invite your Crew' })).toBeNull();
    expect(screen.queryByText(/can opt in\./)).toBeNull();
    // The outline sits on the locked days.
    expect(screen.getByRole('region', { name: 'Friday, Jan 22' })).toBeTruthy();
  });

  it('DATE-03 the panel waits for the account, a double tap saves once, and a failed lock changes nothing', async () => {
    const trip = cabin();
    const { repo } = await show(trip);
    const panel = await openPanel();
    repo.failNext = true;
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    expect((await panel.findByRole('alert')).textContent).toBe('Your change didn’t save. Check your connection and try again.');
    expect(current(trip.id)!.chosenDateId).toBeNull();
    expect(repo.rows.get(trip.id)!.status).toBe('voting');

    const save = repo.saveVenture;
    let finish = () => {};
    const held = new Promise<void>((resolve) => { finish = resolve; });
    repo.calls.length = 0;
    repo.saveVenture = async (t) => { await held; return save(t); };
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    await act(async () => {});
    // Still the panel, not the locked card, until the save is confirmed.
    expect(screen.getByRole('heading', { name: 'Lock these dates' })).toBeTruthy();
    expect(screen.queryByText('Venture dates in use')).toBeNull();
    await act(async () => finish());
    await waitFor(() => expect(repo.rows.get(trip.id)!.status).toBe('planning'));
    expect(repo.calls.filter((c) => c.startsWith('saveVenture'))).toHaveLength(1);
    expect(current(trip.id)!.dateOptions).toHaveLength(1);
  });

  it('DATE-03 Cancel locks nothing', async () => {
    const trip = cabin();
    const { repo } = await show(trip);
    const panel = await openPanel();
    fireEvent.click(panel.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('heading', { name: 'Lock these dates' })).toBeNull();
    expect(repo.rows.get(trip.id)!.status).toBe('voting');
  });

  it('CREW-08 refuses an RSVP by later than three days before the start', async () => {
    const trip = cabin();
    const { repo } = await show(trip);
    const panel = await openPanel();
    fireEvent.change(panel.getByLabelText(/^RSVP by/), { target: { value: '2027-01-20' } });
    fireEvent.submit(screen.getByRole('heading', { name: 'Lock these dates' }).closest('form')!);
    expect(panel.getByRole('alert').textContent).toBe('Pick an RSVP by day from Wed, Dec 23 to Tue, Jan 19.');
    expect(repo.rows.get(trip.id)!.status).toBe('voting');
  });

  it('DATE-03 before anyone answers, tapping a proposed day chooses it, and the panel says people can still join', async () => {
    const trip = cabin();
    await show(trip, 'dates', []);
    expect(await screen.findByRole('button', { name: /January 23, 2027/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Lock / })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /January 23, 2027/ }));
    const panel = await openPanel();
    expect(panel.getByText('Fri, Jan 22 – Sun, Jan 24')).toBeTruthy();
    expect(panel.getByLabelText(/^RSVP by/)).toBeTruthy();
    expect(panel.getByText('No one has answered yet, so people can still join from your link and RSVP to this date.')).toBeTruthy();
  });

  it.each([['never shared', undefined], ['shared before', 6]])('DATE-03 / CREW-04 a date locked before anyone answers opens like a fixed date: %s', async (_, limit) => {
    const trip = cabin({ maxCrewOptIns: limit });
    const { repo, go } = await show(trip, 'dates', []);
    fireEvent.click(await screen.findByRole('button', { name: /January 23, 2027/ }));
    const panel = await openPanel();
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    await waitFor(() => expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`));
    expect(repo.rows.get(trip.id)!.open_after_lock).toBe(true);
    expect(current(trip.id)!.openAfterLock).toBe(true);
    go('plan');
    if (limit) {
      // The chat has the link already, so the locked date is shared into it.
      expect(await screen.findByRole('button', { name: 'Share the date' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Invite your Crew' })).toBeNull();
    } else {
      fireEvent.click(await screen.findByRole('button', { name: 'Invite your Crew' }));
      expect(screen.getByLabelText('Max crew opt-ins')).toBeTruthy();
      expect(screen.getByLabelText(/^RSVP by/)).toBeTruthy();
      expect(screen.queryByText('Not shared yet')).toBeNull();
    }
    go('who');
    if (limit) expect(await screen.findByLabelText('Max crew opt-ins')).toBeTruthy();
  });

  it('DATE-03 someone answering while the panel is open closes joining, as the account decides', async () => {
    const trip = cabin();
    const { repo } = await show(trip, 'dates', []);
    fireEvent.click(await screen.findByRole('button', { name: /January 23, 2027/ }));
    const panel = await openPanel();
    repo.rosters.set(trip.id, [member('Ana', weekend)]);
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    await waitFor(() => expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`));
    expect(current(trip.id)!.openAfterLock).toBeUndefined();
  });

  it('CREW-08 a date that starts today needs a start time still to come, and RSVP by is that start', async () => {
    const today = { earliestDeparture: '2026-12-23', latestReturn: '2026-12-24', preferredRanges: [], excludedRanges: [],
      proposedRanges: [{ start: '2026-12-23', end: '2026-12-24' }], struckDays: [], lengthNights: 0, optInBy: '2026-12-23T11:00' };
    const trip = cabin({ availability: today });
    const { repo } = await show(trip, 'dates', [member('Ana', ['2026-12-23'])]);
    const panel = await openPanel('Wed, Dec 23');
    expect(panel.queryByLabelText(/RSVP by/)).toBeNull();
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    expect(panel.getByRole('alert').textContent).toMatch(/Add a start time/);
    fireEvent.click(panel.getByRole('button', { name: 'Add times' }));
    fireEvent.click(panel.getByRole('button', { name: /^Evening/ }));
    fireEvent.click(panel.getByRole('button', { name: /^Lock / }));
    await waitFor(() => expect(repo.rows.get(trip.id)!.status).toBe('planning'));
    expect(repo.rows.get(trip.id)!.rsvp_by).toBe('2026-12-24T02:00:00.000Z');
  });

  it('DATE-03 a locked date can’t be unlocked back into voting; Change the date fixes it', async () => {
    const trip = locked();
    await show(trip);
    expect(await screen.findByText('Venture dates in use')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Unlock these dates' })).toBeNull();
    expect(screen.getByText(/To pick another date, use/)).toBeTruthy();
  });
});

/** The same Venture after **Lock this date**, not shared yet. */
function locked(patch: Partial<Trip> = {}): Trip {
  const trip = cabin();
  return {
    ...trip, chosenDateId: 'd1', rsvpBy: '2026-12-30T23:59', unsharedChange: { kind: 'locked' },
    dateOptions: [{ id: 'd1', label: '2 nights', start: '2027-01-22', end: '2027-01-24', flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates: true }],
    ...patch,
  };
}

describe('Share the date (DATE-03)', () => {
  it('DATE-03 Who shows Not shared yet until a share, then Shared with Share again; the link goes alone', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const trip = locked();
    const { repo } = await show(trip, 'who');
    expect(await screen.findByText('Not shared yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share the date' }));
    // Email shows no card, so it carries the dates and the deadline.
    const mail = decodeURIComponent((await screen.findByRole('link', { name: 'Email' })).getAttribute('href')!);
    expect(mail).toContain('The dates are set for Cabin weekend: Fri, Jan 22 – Sun, Jan 24. RSVP by Wed, Dec 30.');
    fireEvent.click(screen.getByRole('button', { name: 'Copy invite' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite/g1`));
    expect(await screen.findByText('Shared')).toBeTruthy();
    // What to do next stays on screen after the copy.
    expect(screen.getByText('Invite copied. Paste it into your group chat.')).toBeTruthy();
    expect(screen.queryByText('Not shared yet')).toBeNull();
    expect(screen.getByRole('button', { name: 'Share again' })).toBeTruthy();
    expect(current(trip.id)).toMatchObject({ dateShared: true });
    expect(current(trip.id)!.unsharedChange).toBeUndefined();
    // The account holds it at once: a Planner who leaves for the chat must not lose Shared.
    const held = repo.rows.get(trip.id)!.planning_data as { dateShared?: boolean };
    expect(held.dateShared).toBe(true);
  });

  it('DATE-03 closing the share menu keeps the reminder and the lock', async () => {
    const trip = locked();
    const share = vi.fn(() => Promise.reject(new DOMException('closed', 'AbortError')));
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    const media = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q === '(pointer: coarse)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      const { repo } = await show(trip, 'plan');
      fireEvent.click(await screen.findByRole('button', { name: 'Share the date' }));
      await waitFor(() => expect(share).toHaveBeenCalledWith({ title: 'Cabin weekend', url: `${window.location.origin}/invite/g1` }));
      expect(screen.getByText('Not shared yet')).toBeTruthy();
      expect(repo.rows.get(trip.id)!.status).toBe('planning');
      // The same button shares again.
      await waitFor(() => expect((screen.getByRole('button', { name: 'Share the date' }) as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(screen.getByRole('button', { name: 'Share the date' }));
      await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
    } finally {
      window.matchMedia = media;
      Reflect.deleteProperty(navigator, 'share');
    }
  });

  it('CREW-08 a locked date left unshared past RSVP by asks for a new one before sharing', async () => {
    vi.setSystemTime(new Date('2027-01-02T20:00:00Z'));
    const trip = locked();
    const { repo } = await show(trip, 'plan');
    expect(await screen.findByText('Not shared yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share the date' }));
    // Anyone with the link can RSVP, so how many can join stays in reach.
    expect(screen.getByLabelText('Max crew opt-ins')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/^RSVP by/), { target: { value: '2027-01-10' } });
    // With a deadline ahead again, the panel can share.
    await waitFor(() => expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(false));
    expect(repo.rows.get(trip.id)!.schedule_start_date).toBe('2027-01-22');
  });

  it('DATE-04 Who counts going, can’t make it and pending apart, and keeps the days each person offered', async () => {
    await show(locked(), 'who', [member('Ana', weekend, 'in'), member('Ben', weekend, 'out'), member('Eli', ['2027-01-23'])]);
    expect(await screen.findByText('1 going · 1 can’t make it · 1 yet to RSVP')).toBeTruthy();
    const rows = [...document.querySelectorAll('.who-answer')].map((r) => r.textContent);
    expect(rows[0]).toMatch(/^Ana · Going ?While voting: Jan 22–24 work$/);
    expect(rows[2]).toMatch(/^Eli · No answer yet ?While voting: Jan 23 works$/);
    // Anyone with the link can still RSVP, so the Planner can cap how many.
    expect(screen.getByLabelText('Max crew opt-ins')).toBeTruthy();
  });
});

describe('Change the date after a lock (D7)', () => {
  it('DATE-03 the panel shows who can make each proposed day, and any day can still be picked', async () => {
    const trip = locked({ unsharedChange: undefined, dateShared: true });
    const { repo } = await show(trip, 'plan');
    fireEvent.click(await screen.findByRole('button', { name: 'Change the date' }));
    const sat = screen.getByRole('button', { name: 'Select January 23, 2027 (current date), 3 of 3 can make it' });
    expect(sat.className).toContain('heat-3');
    expect(sat.querySelector('.mc-sub')!.textContent).toBe('3');
    expect(screen.getByRole('button', { name: 'Select January 28, 2027, 0 of 3 can make it' })).toBeTruthy();
    expect(screen.getByText('How many can make it')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Select January 30, 2027' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select January 31, 2027' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    expect(await screen.findByRole('heading', { name: 'Let your Crew know' })).toBeTruthy();
    expect(repo.rows.get(trip.id)!.schedule_start_date).toBe('2027-01-30');
    expect(current(trip.id)!.dateShared).toBeUndefined();
  });

  it('DATE-03 changing a locked date nobody was sent still offers Share the date, not a change', async () => {
    const trip = locked();
    await show(trip, 'plan');
    fireEvent.click(await screen.findByRole('button', { name: 'Change the date' }));
    fireEvent.click(screen.getByRole('button', { name: /^Select January 28, 2027/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Select January 29, 2027/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save new date' }));
    expect(await screen.findByRole('img', { name: /Thu, Jan 28 – Fri, Jan 29\. The dates are set\. RSVP by / })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Let your Crew know' })).toBeNull();
    // Focus moves in an effect after the card is drawn, which a busy machine can run a moment later.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Share the date' })));
  });
});
