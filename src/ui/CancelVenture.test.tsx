import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { newIdea } from '../domain/board';
import { canCancel } from '../domain/cancel';
import { createTrip, duplicateTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider, useVentures } from '../state/store';
import { HeaderShare } from './HeaderShare';
import { inOrder, TripMenu } from './TripList';
import { TripView } from './TripView';
import { VentureCard } from './VentureCard';

const ID = 'dawn';
function dawn(patch: Partial<Trip> = {}): Trip {
  const trip = createTrip({
    name: 'Dawn patrol', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2099-03-12', end: '2099-03-15', flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates: true }],
  });
  const plan = (id: string, name: string, booked: boolean) => ({ ...newIdea(name, 'activities'), id, decisionId: `d${id}`, day: 0, status: 'selected' as const, booked });
  const candidates = [plan('1', 'Surf lesson', true), plan('2', 'Beach walk', false)];
  return {
    ...trip, id: ID, chosenDateId: trip.dateOptions[0].id, groupToken: 'g1', maxCrewOptIns: 8, photoPath: 'u1/dawn/p.jpg', candidates,
    decisions: candidates.map((c) => ({ id: c.decisionId, category: 'activities' as const, day: 0, title: c.name, mode: 'direct' as const })), ...patch,
  };
}

let current: () => Trip | undefined = () => undefined;
function Screen() {
  const { data } = useVentures();
  current = () => data.trips.find((t) => t.id === ID);
  return <><HeaderShare id={ID} /><TripView id={ID} tab="setup" /></>;
}
async function openEdit(trip = dawn()): Promise<FakeRepo> {
  const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
  repo.profiles.set('u1', { displayName: 'Maya', photoUrl: null });
  await repo.launchVenture(trip);
  render(<StoreProvider repo={repo}><Screen /></StoreProvider>);
  await screen.findByText('Edit Venture');
  return repo;
}
const button = (name: string) => screen.getByRole('button', { name });
async function ask() {
  fireEvent.click(button('Cancel Venture'));
  const heading = await screen.findByRole('heading', { name: 'Cancel this Venture?' });
  await waitFor(() => expect(document.activeElement).toBe(heading));
}
const confirm = () => act(async () => { fireEvent.click(document.querySelector('.cancel-venture .btn.danger')!); });

afterEach(() => {
  cleanup();
  localStorage.clear();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('Cancel Venture', () => {
  it('CREW-13 asks first, says it’s final and lists only what’s booked; Keep it changes nothing', async () => {
    const repo = await openEdit();
    await ask();
    expect(screen.getByText('Your Crew will see it was cancelled. You can’t undo this.')).toBeTruthy();
    expect([...document.querySelectorAll('.cancel-booked li')].map((li) => li.textContent)).toEqual(['Surf lesson']);
    fireEvent.click(button('Keep it'));
    await waitFor(() => expect(document.activeElement).toBe(button('Cancel Venture')));
    expect(repo.calls.filter((c) => c.startsWith('saveVenture'))).toEqual([]);
  });

  it('CREW-13 once saved, the board is read-only and Let your Crew know sends the message picked', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const repo = await openEdit();
    await ask();
    await confirm();
    const heading = await screen.findByRole('heading', { name: 'Let your Crew know' });
    expect(document.activeElement).toBe(heading);
    expect(repo.rows.get(ID)!.cancelled_at).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dawn patrol was cancelled.');
    const slide = screen.getByRole('img', { name: 'From Maya. Dawn patrol. Cancelled' });
    expect(slide.innerHTML).toContain('>CANCELLED<');
    expect(slide.innerHTML).not.toMatch(/<image|MAR 12/);
    for (const name of [/Add to the Venture/, /Edit details/, /Invite your Crew/, /Change the date/, /Share with your Crew/]) expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.getByText('Surf lesson').parentElement!.textContent).toContain('Booked');
    expect(screen.getByText('Beach walk').parentElement!.textContent).not.toContain('Booked');

    fireEvent.click(screen.getByRole('radio', { name: 'Dawn patrol is cancelled. Let’s find another time.' }));
    fireEvent.click(button('Share'));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy message' }));
    await waitFor(() => expect(current()!.unsharedChange).toBeUndefined());
    expect(writeText).toHaveBeenCalledWith(`Dawn patrol is cancelled. Let’s find another time.\n${window.location.origin}/invite/g1`);
    expect(current()!.cancelledAt).toBeTruthy();
  });

  it('CREW-13 Not now leaves a reminder', async () => {
    await openEdit();
    await ask();
    await confirm();
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    expect((await screen.findByText('Not shared yet')).parentElement!.textContent).toContain('Cancelled · Not shared yet');
  });

  it('CREW-13 a failed save says so and leaves the Venture live; trying again cancels it', async () => {
    const repo = await openEdit();
    await ask();
    repo.failNext = true;
    await confirm();
    expect((await screen.findByRole('alert')).textContent).toContain('Failed to fetch');
    expect(current()!.cancelledAt).toBeUndefined();
    await confirm();
    await screen.findByRole('heading', { name: 'Let your Crew know' });
  });

  it('CREW-13 a newer version from another device is shown instead of cancelled over', async () => {
    const repo = await openEdit();
    await ask();
    repo.rows.set(ID, { ...repo.rows.get(ID)!, title: 'Dusk patrol', revision: crypto.randomUUID() });
    await confirm();
    expect((await screen.findByRole('alert')).textContent).toBe('This Venture changed. Review it and try again.');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dusk patrol');
    expect(repo.rows.get(ID)!.cancelled_at).toBeNull();
  });

  it('CREW-13 a retry after a lost answer finds it cancelled', async () => {
    const repo = await openEdit();
    await ask();
    const save = repo.saveVenture;
    repo.saveVenture = async (...args) => { await save(...args); repo.saveVenture = save; throw new Error('connection lost'); };
    await confirm();
    await screen.findByRole('alert');
    await confirm();
    await screen.findByRole('heading', { name: 'Let your Crew know' });
  });

  it('CREW-13 only a Venture with a link that isn’t over can be cancelled, and only the others can be exited', async () => {
    const trip = dawn();
    expect(canCancel(trip, '2099-03-15')).toBe(true);
    expect(canCancel(trip, '2099-03-16')).toBe(false);
    expect(canCancel({ ...trip, groupToken: undefined }, '2099-01-01')).toBe(false);
    expect(canCancel({ ...trip, cancelledAt: '2098-01-01T00:00:00Z' }, '2099-01-01')).toBe(false);
    for (const [t, exits] of [[trip, 0], [{ ...trip, cancelledAt: '2098-01-01T00:00:00Z' }, 1], [{ ...trip, groupToken: undefined }, 1]] as const) {
      render(<StoreProvider><TripMenu t={t} /></StoreProvider>);
      fireEvent.click(button('Actions for Dawn patrol'));
      expect(screen.queryAllByRole('menuitem', { name: 'Exit Venture' })).toHaveLength(exits);
      cleanup();
    }
  });

  it('CREW-13 in the list it’s marked Cancelled, never next, and a duplicate starts live', () => {
    const gone = dawn({ cancelledAt: '2098-01-01T00:00:00Z', unsharedChange: { kind: 'cancelled' } });
    const later = dawn({ id: 'later', name: 'Later' });
    const { next, rest, past } = inOrder([gone, later], '2099-01-01');
    expect([next?.name, rest.length, past.map((t) => t.name)]).toEqual(['Later', 0, ['Dawn patrol']]);
    render(<VentureCard t={gone} link="/x" />);
    expect(screen.getByText('Cancelled')).toBeTruthy();
    const copy = duplicateTrip(gone);
    expect([copy.cancelledAt, copy.unsharedChange]).toEqual([undefined, undefined]);
  });
});
