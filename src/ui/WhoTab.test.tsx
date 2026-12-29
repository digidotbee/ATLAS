import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { newIdea } from '../domain/board';
import { blankDateOption, createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider, useStoreActions, useVentures } from '../state/store';
import { WhoTab } from './WhoTab';
import { DayCounts } from './CrewCalendar';
import { countsByDay, daysOfRuns } from '../domain/crewAnswer';

let saved: Trip | null = null;
function Harness({ start }: { start: Trip }) {
  const [trip, setTrip] = useState(start);
  saved = trip;
  return <WhoTab trip={trip} update={(fn) => setTrip((t) => fn(t))} />;
}

/** The Venture as the signed-in account has it, which a change made in the database reaches by a reload. */
function AccountHarness({ id }: { id: string }) {
  const { data } = useVentures();
  const { updateTrip } = useStoreActions();
  const trip = data.trips.find((t) => t.id === id);
  saved = trip ?? null;
  return trip ? <WhoTab trip={trip} update={(fn) => updateTrip(id, fn)} /> : null;
}

const weekend = (): Trip => ({
  ...createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] }),
  maxCrewOptIns: 3,
  groupToken: 'g1',
  availability: { earliestDeparture: '2027-06-04', latestReturn: '2027-06-06', preferredRanges: [], excludedRanges: [], proposedRanges: [{ start: '2027-06-04', end: '2027-06-06' }], struckDays: [], lengthNights: 2 },
});

function withCrew(trip: Trip, repo = fakeRepo({ id: 'u1', email: 'planner@example.test' })): FakeRepo {
  repo.rosters.set(trip.id, [
    { id: 'm2', name: 'Cora Bell', loggedIn: true, photoUrl: 'https://storage.example/c.jpg', answered: true, days: ['2027-06-04', '2027-06-05', '2027-06-06'], rsvp: null },
    { id: 'm1', name: 'Linda', loggedIn: false, photoUrl: null, answered: true, days: ['2027-06-05'], rsvp: null },
  ]);
  return repo;
}
const open = (repo: FakeRepo, trip: Trip) => render(<StoreProvider repo={repo}><Harness start={trip} /></StoreProvider>);
const openAccount = (repo: FakeRepo, trip: Trip) => render(<StoreProvider repo={repo}><AccountHarness id={trip.id} /></StoreProvider>);

afterEach(() => {
  cleanup();
  saved = null;
});

describe('Who', () => {
  it('DATE-04 shows who is going and who can’t make it, with attendance counted apart from spots', async () => {
    const trip = weekend();
    const repo = fakeRepo({ id: 'u1', email: 'planner@example.test' });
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

  it('CREW-05 someone who answered for others shows how many, and every count is of people', async () => {
    const trip = { ...weekend(), maxCrewOptIns: 6 };
    const repo = fakeRepo({ id: 'u1', email: 'planner@example.test' });
    repo.rosters.set(trip.id, [
      { id: 'm1', name: 'Linda', loggedIn: false, photoUrl: null, answered: false, days: [], rsvp: 'in', party: 3 },
      { id: 'm2', name: 'Ben', loggedIn: false, photoUrl: null, answered: false, days: [], rsvp: 'out', party: 1 },
    ]);
    open(repo, trip);
    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.who-answer')?.textContent)).toEqual(['Linda + 2 · Going', 'Ben · Can’t make it']);
    expect(screen.getByText('4 of 6 spots filled')).toBeTruthy();
    expect(screen.getByText('3 going · 1 can’t make it')).toBeTruthy();
  });

  it('DATE-02 says who hasn’t answered the new dates, beside the answer they gave before', async () => {
    const trip = weekend();
    const repo = withCrew(trip);
    repo.rosters.get(trip.id)![1].outdated = true;
    open(repo, trip);
    const rows = (await screen.findAllByRole('listitem')).map((r) => r.querySelector('.who-answer')?.textContent ?? '');
    expect(rows[0]).not.toContain('new dates');
    expect(rows[1]).toMatch(/^Linda · .+Hasn’t answered your new dates$/);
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
    expect(rows[1].querySelector('.who-avatar')?.textContent).toBe('L');
  });

  it('BOARD-06 offers each person’s approval only once a place is someone’s home, off until the Planner turns it on', async () => {
    const plain = weekend();
    open(withCrew(plain), plain);
    await screen.findAllByRole('listitem');
    expect(screen.queryByRole('checkbox', { name: /home addresses/ })).toBeNull();
    cleanup();

    const trip = { ...weekend(), candidates: [{ ...newIdea('Dinner', 'food'), location: '12 Sample Street', placeKind: 'home' as const }] };
    const repo = withCrew(trip);
    repo.rosters.get(trip.id)!.push({ id: 'm3', name: 'Ben', loggedIn: false, photoUrl: null, answered: true, days: [], rsvp: 'out' });
    open(repo, trip);
    const linda = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Linda can see home addresses' });
    expect(linda.checked).toBe(false);
    expect(screen.queryByRole('checkbox', { name: /^Ben/ })).toBeNull();
    fireEvent.click(linda);
    await waitFor(() => expect(linda.checked).toBe(true));
    expect(repo.calls).toContain('setSeesHomes m1 true');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Cora Bell can see home addresses' }).checked).toBe(false);
    fireEvent.click(linda);
    await waitFor(() => expect(linda.checked).toBe(false));
    expect(repo.calls).toContain('setSeesHomes m1 false');
  });

  it('CREW-03 the Planner approves someone who asked to help plan, and can change it on their row', async () => {
    const trip = weekend();
    const repo = withCrew(trip);
    repo.rosters.set(trip.id, repo.rosters.get(trip.id)!.map((m) => ({ ...m, loggedIn: true, help: 'asked' })));
    open(repo, trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Linda' }));
    const box = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Linda can add ideas' });
    expect(box.checked).toBe(true);
    expect(screen.getByText('· Helps plan', { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Not now, Cora Bell' }));
    const later = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Cora Bell can add ideas' });
    expect(later.checked).toBe(false);
    expect(screen.queryByText(/wants to help plan/)).toBeNull();
    fireEvent.click(later);
    await waitFor(() => expect(later.checked).toBe(true));
    expect(repo.calls.filter((c) => c.startsWith('setHelpsPlan'))).toEqual(['setHelpsPlan m1 true', 'setHelpsPlan m2 false', 'setHelpsPlan m2 true']);
  });

  it('CREW-03 the Planner picks someone who logged in without being asked, but not a guest', async () => {
    const trip = weekend();
    const repo = withCrew(trip);
    repo.rosters.set(trip.id, repo.rosters.get(trip.id)!.map((m) => ({ ...m, loggedIn: m.id === 'm1' })));
    open(repo, trip);
    const box = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Linda can add ideas' });
    expect(box.checked).toBe(false);
    expect(screen.queryByRole('checkbox', { name: 'Cora Bell can add ideas' })).toBeNull();
    fireEvent.click(box);
    expect(await screen.findByText('· Helps plan', { exact: false })).toBeTruthy();
    expect(repo.calls).toContain('setHelpsPlan m1 true');
    // ifcancan sends nothing, so the Planner tells them.
    expect(screen.getByRole('status').textContent).toMatch(/Let them know/);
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

  /** Locked for a weekend far ahead, RSVP by passed: Linda going, Marcus never answered. */
  function lateCrew(): { repo: FakeRepo; trip: Trip } {
    const base = weekend();
    const trip: Trip = { ...base, chosenDateId: 'd1', rsvpBy: '2026-01-01T23:59',
      dateOptions: [{ ...blankDateOption(), id: 'd1', start: '2096-06-04', end: '2096-06-06', fixedDates: true }] };
    const repo = fakeRepo({ id: 'u1', email: 'planner@example.test' });
    repo.rosters.set(trip.id, [
      { id: 'm2', name: 'Marcus', loggedIn: true, photoUrl: null, answered: true, days: ['2027-06-05'], rsvp: null, lapsed: true },
      { id: 'm1', name: 'Linda', loggedIn: false, photoUrl: null, answered: true, days: ['2027-06-05'], rsvp: 'in' },
    ]);
    return { repo, trip };
  }

  it('CREW-08 after RSVP by, someone who never answered is listed last as Didn’t respond and holds no spot', async () => {
    const { repo, trip } = lateCrew();
    open(repo, trip);
    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.who-answer strong')?.textContent)).toEqual(['Linda', 'Marcus']);
    expect(rows[1].textContent).toContain('Marcus · Didn’t respond');
    expect(rows[1].textContent).toContain('While voting: Saturday works');
    expect(screen.getByText('1 of 3 spots filled')).toBeTruthy();
    expect(screen.getByText('1 going · 0 can’t make it · 1 didn’t respond')).toBeTruthy();
  });

  it('CREW-08 Let back in restores the entry and its earlier answer, and says the link works again', async () => {
    const { repo, trip } = lateCrew();
    open(repo, trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Let Marcus back in' }));
    expect(await screen.findByText('2 of 3 spots filled')).toBeTruthy();
    const marcus = screen.getAllByRole('listitem').find((r) => r.textContent?.includes('Marcus'))!;
    expect(marcus.textContent).toContain('Marcus · No answer yet');
    expect(marcus.textContent).toContain('While voting: Saturday works');
    expect(marcus.textContent).toContain('Let them know: their link works again until the Venture starts.');
    expect(repo.calls).toContain('letBackIn m2');
  });

  it('CREW-08 Let back in says when every spot is filled', async () => {
    const { repo, trip } = lateCrew();
    repo.letBackIn = async () => ({ outcome: 'full', limit: 3 });
    open(repo, trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Let Marcus back in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('All 3 spots are filled. Raise Max crew opt-ins to let Marcus back in.');
    expect(screen.getByText('1 of 3 spots filled')).toBeTruthy();
  });

  it('CREW-08 Let back in says when there’s no room for everyone the answer covered', async () => {
    const { repo, trip } = lateCrew();
    repo.rosters.get(trip.id)!.find((m) => m.id === 'm2')!.party = 3;
    repo.letBackIn = async () => ({ outcome: 'full', limit: 3 });
    open(repo, trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Let Marcus back in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Marcus answered for 3, and there aren’t enough spots. Raise Max crew opt-ins to let Marcus back in.');
  });

  /** Two people in a Venture for two, and Priya asking to join. */
  async function askedToJoin(): Promise<{ repo: FakeRepo; trip: Trip }> {
    const trip = { ...weekend(), maxCrewOptIns: 2 };
    const repo = withCrew(trip, fakeRepo({ id: 'u1', email: 'dot@example.test' }));
    await repo.launchVenture(trip);
    repo.spots.set('g1', { venture: trip.id, requests: [{ id: 's1', name: 'Priya', made: false, account: 'u2', emailed: false }] });
    return { repo, trip };
  }

  it('CREW-08 someone who missed RSVP by asks to come back, and Let back in makes room if it has to', async () => {
    const { repo, trip } = await askedToJoin();
    repo.rosters.get(trip.id)!.push({ id: 'm9', name: 'Marcus', loggedIn: true, photoUrl: null, answered: true, days: [], rsvp: null, lapsed: true });
    // Joining has closed, which doesn't stop this.
    repo.spots.set('g1', { venture: trip.id, open: false, requests: [{ id: 's2', name: 'Marcus', made: false, emailed: false, back: true, emailMe: true, account: 'u3' }] });
    openAccount(repo, trip);
    const asking = within(await screen.findByLabelText('Asking for a spot'));
    expect(asking.getByText('Marcus').closest('p')!.textContent).toBe('Marcus missed RSVP by and asked to come back.');
    fireEvent.click(asking.getByRole('button', { name: 'Let Marcus back in' }));
    expect((await screen.findByText(/is back in\./)).textContent).toBe('Marcus is back in. We emailed them the link.');
    expect(screen.getByText('3 of 3 spots filled')).toBeTruthy();
    expect(saved?.maxCrewOptIns).toBe(3);
  });

  it('CREW-05 Make room says ifcancan emailed someone who chose that', async () => {
    const { repo, trip } = await askedToJoin();
    repo.spots.get('g1')!.requests[0].emailMe = true;
    openAccount(repo, trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Make room for Priya' }));
    expect((await screen.findByText(/We emailed them the link/)).textContent).toBe('There’s room for Priya now. We emailed them the link.');
  });

  it('CREW-05 Make room raises the limit by one for someone who asked, and says to tell them', async () => {
    const { repo, trip } = await askedToJoin();
    openAccount(repo, trip);
    expect((await screen.findByText('Priya')).closest('p')!.textContent).toBe('Priya asked to join.');
    fireEvent.click(screen.getByRole('button', { name: 'Make room for Priya' }));
    expect(await screen.findByText(/There’s room for/)).toBeTruthy();
    expect(screen.getByText('2 of 3 spots filled')).toBeTruthy();
    // This screen takes the version with the new limit, or its next save would be refused as older.
    expect(saved?.maxCrewOptIns).toBe(3);
    // The held spot counts, so the limit can't drop under it.
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Max crew opt-ins' }), { target: { value: '2' } });
    expect(saved?.maxCrewOptIns).toBe(3);
    fireEvent.click(await screen.findByRole('button', { name: 'Take back Priya’s spot' }));
    expect(await screen.findByText('2 of 2 spots filled')).toBeTruthy();
    expect(screen.queryByText(/Priya/)).toBeNull();
  });

  it('CREW-05 Not now clears the request and leaves the limit', async () => {
    const { repo, trip } = await askedToJoin();
    openAccount(repo, trip);
    fireEvent.click(await screen.findByRole('button', { name: 'Not now, Priya' }));
    await waitFor(() => expect(screen.queryByText('Priya')).toBeNull());
    expect(saved?.maxCrewOptIns).toBe(2);
  });

  it('CREW-05 once joining closes, a request stays listed without Make room', async () => {
    const { repo, trip } = await askedToJoin();
    repo.spots.get('g1')!.open = false;
    openAccount(repo, trip);
    expect(await screen.findByText('Joining has closed, so there’s no room to make.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make room for Priya' })).toBeNull();
  });

  it('CREW-05 after RSVP by, Let in brings someone new in, raising the limit only when no spot is free', async () => {
    const { repo, trip } = await askedToJoin();
    Object.assign(repo.spots.get('g1')!, { late: true });
    openAccount(repo, trip);
    expect(await screen.findByText('RSVPs have closed, so they need your OK. Let in raises Max crew opt-ins by one if every spot is taken.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make room for Priya' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Let Priya in' }));
    expect((await screen.findByText(/^You let/)).textContent).toBe('You let Priya in. Let them know: the link they have works.');
    expect(saved?.maxCrewOptIns).toBe(3);
    expect(screen.getByRole('button', { name: 'Take back Priya’s spot' })).toBeTruthy();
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
    render(<DayCounts runs={runs} total={2} counts={countsByDay([{ days: ['2027-06-05'] }, { days: ['2027-06-05', '2027-06-06'] }], daysOfRuns(runs))} />);
    expect(screen.getByRole('img', { name: /June 5, 2027, 2 of 2 can make it/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /June 4, 2027, 0 of 2 can make it/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /June 3, 2027, Not proposed/ })).toBeTruthy();
  });
});
