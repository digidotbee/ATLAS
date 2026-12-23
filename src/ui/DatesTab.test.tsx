import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import type { CrewMember } from '../cloud/crew';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider } from '../state/store';
import { DatesTab } from './DatesTab';

function Harness({ start }: { start: Trip }) {
  const [trip, setTrip] = useState(start);
  return <DatesTab trip={trip} update={(fn) => setTrip((t) => fn(t))} />;
}

/** June 11–13, 2027 (Friday to Sunday) and June 15–16, with the given length. */
const proposal = (lengthNights: number | null): Trip => ({
  ...createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] }),
  groupToken: 'g1',
  availability: {
    earliestDeparture: '2027-06-11', latestReturn: '2027-06-16', preferredRanges: [], excludedRanges: [],
    proposedRanges: [{ start: '2027-06-11', end: '2027-06-13' }, { start: '2027-06-15', end: '2027-06-16' }],
    struckDays: [], lengthNights, optInBy: '2027-06-01T18:00',
  },
});

const all = ['2027-06-11', '2027-06-12', '2027-06-13'];
const member = (id: string, name: string, days: string[], answered = true): CrewMember =>
  ({ id, name, loggedIn: false, photoUrl: null, answered, days, rsvp: null });

function withCrew(trip: Trip, members: CrewMember[]): FakeRepo {
  const repo = fakeRepo();
  repo.rosters.set(trip.id, members);
  return repo;
}
const open = (repo: FakeRepo, trip: Trip) => render(<StoreProvider repo={repo}><Harness start={trip} /></StoreProvider>);

afterEach(cleanup);

describe('Review dates, the voting workspace (DATE-01)', () => {
  it('DATE-01 Who can make it? opens into the card, heat map first, and See who opens the answers', async () => {
    const trip = proposal(2);
    open(withCrew(trip, [member('a', 'Ana', all), member('e', 'Eli', ['2027-06-12'])]), trip);
    const title = await screen.findByRole('button', { name: /^Who can make it\?/ });
    expect(title.textContent).toContain('2 answers so far.');
    const card = document.getElementById(title.getAttribute('aria-controls')!)!;
    expect(title.getAttribute('aria-expanded')).toBe('false');
    expect(card.hasAttribute('inert')).toBe(true);
    fireEvent.click(title);
    expect(title.getAttribute('aria-expanded')).toBe('true');
    expect(card.hasAttribute('inert')).toBe(false);
    // The counts per day sit above the best stretches.
    const calendar = card.querySelector('.day-counts')!;
    const stretches = card.querySelector('.best-stretches')!;
    expect(calendar.compareDocumentPosition(stretches) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const seeWho = within(card).getByRole('button', { name: 'See who' });
    const answers = document.getElementById(seeWho.getAttribute('aria-controls')!)!;
    expect(answers.hasAttribute('inert')).toBe(true);
    fireEvent.click(seeWho);
    expect(answers.hasAttribute('inert')).toBe(false);
    expect(within(answers).getAllByRole('listitem').map((p) => p.textContent)).toEqual(['Ana · Friday–Sunday work', 'Eli · Saturday works']);
  });

  it('DATE-01 shows each answer as a pill, a pending answer apart from None of these work, with the time left to opt in', async () => {
    const trip = proposal(2);
    open(withCrew(trip, [member('a', 'Ana', all), member('b', 'Ben', []), member('c', 'Cy', [], false)]), trip);
    const pills = within(await screen.findByRole('list', { name: 'Answers' })).getAllByRole('listitem');
    expect(pills.map((p) => p.textContent)).toEqual(['Ana · Friday–Sunday work', 'Ben · None of these work', 'Cy · No answer yet']);
    expect(pills[2].className).toBe('pending');
    expect(screen.getByText(/^Remaining time to opt in: /)).toBeTruthy();
  });

  it('DATE-01 lists the best stretches of the length with the story’s summary, and rings the best on the calendar', async () => {
    const trip = proposal(2);
    open(withCrew(trip, [
      member('a', 'Ana', all), member('b', 'Ben', all), member('c', 'Cy', all), member('d', 'Dee', all), member('e', 'Eli', ['2027-06-12']),
    ]), trip);
    const best = await screen.findByRole('button', { name: /Fri, Jun 11 – Sun, Jun 13/ });
    expect(best.textContent).toContain('4 for all 3 days · 1 for Saturday only');
    // June 15–16 is too short for three days, so the first run holds the only stretch.
    expect(screen.getAllByRole('button', { name: /for all|for part|only/ })).toHaveLength(1);
    expect(screen.getByRole('img', { name: /June 12, 2027, 5 of 5 can make it, in the ringed stretch/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /June 15, 2027, 0 of 5 can make it$/ })).toBeTruthy();
    expect(screen.getByText(/^Ringed: /).textContent).toBe('Ringed: Fri, Jun 11 – Sun, Jun 13');
  });

  it('DATE-01 tapping a stretch shows who can make which days and rings it; tapping again closes it', async () => {
    const trip = proposal(1);
    open(withCrew(trip, [member('a', 'Ana', ['2027-06-12', '2027-06-13']), member('b', 'Ben', ['2027-06-11']), member('c', 'Cy', ['2027-06-13'])]), trip);
    const sat = await screen.findByRole('button', { name: /Sat, Jun 12 – Sun, Jun 13/ });
    expect(sat.textContent).toContain('1 for both days · 1 for Sunday only');
    const fri = screen.getByRole('button', { name: /Fri, Jun 11 – Sat, Jun 12/ });
    expect(fri.textContent).toContain('2 for part');
    // The best one starts open; opening another closes it.
    expect(sat.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(fri);
    expect(sat.getAttribute('aria-expanded')).toBe('false');
    expect(fri.getAttribute('aria-expanded')).toBe('true');
    const who = within(screen.getByRole('list', { name: 'Who can make Fri, Jun 11 – Sat, Jun 12' })).getAllByRole('listitem');
    expect(who.map((w) => w.textContent)).toEqual(['Ana · Saturday works', 'Ben · Friday works']);
    expect(screen.getByRole('img', { name: /June 11, 2027, 1 of 3 can make it, in the ringed stretch/ })).toBeTruthy();
    fireEvent.click(fri);
    expect(fri.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(fri.getAttribute('aria-controls')!)?.hasAttribute('inert')).toBe(true);
    expect(screen.getByText(/^Ringed: /).textContent).toBe('Ringed: Sat, Jun 12 – Sun, Jun 13');
  });

  it('DATE-01 without a length, Review dates shows counts per day and no stretches', async () => {
    const trip = proposal(null);
    open(withCrew(trip, [member('a', 'Ana', all)]), trip);
    expect(await screen.findByRole('img', { name: /June 11, 2027, 1 of 1 can make it$/ })).toBeTruthy();
    expect(screen.queryByText('Best stretches')).toBeNull();
    expect(screen.queryByText(/^Ringed: /)).toBeNull();
  });

  it('DATE-01 lists no stretch before anyone can make a day', async () => {
    const trip = proposal(2);
    open(withCrew(trip, [member('b', 'Ben', [])]), trip);
    await screen.findByRole('list', { name: 'Answers' });
    expect(screen.queryByText('Best stretches')).toBeNull();
  });
});
