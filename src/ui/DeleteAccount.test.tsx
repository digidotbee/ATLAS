import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { FAKE_CODE, fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { newIdea } from '../domain/board';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { StoreProvider } from '../state/store';

const user = { id: 'user-maya@example.test', email: 'maya@example.test' };
function venture(id: string, name: string, start = '2099-03-12', patch: Partial<Trip> = {}): Trip {
  const trip = createTrip({
    name, destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: '', start, end: start, flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates: true }],
  });
  return { ...trip, id, chosenDateId: trip.dateOptions[0].id, groupToken: `g-${id}`, maxCrewOptIns: 8, ...patch };
}
const booked = { candidates: [{ ...newIdea('Pine Ridge cabin', 'lodging'), id: 'b', decisionId: 'd', status: 'selected' as const, booked: true }] };

async function openIt(trips: Trip[] = [], change: (repo: FakeRepo) => void = () => {}) {
  const repo = fakeRepo(user);
  repo.profiles.set(user.id, { displayName: 'Maya', photoUrl: null });
  for (const t of trips) await repo.launchVenture(t);
  change(repo);
  render(<StoreProvider repo={repo}><App /></StoreProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
  const heading = await screen.findByRole('heading', { name: 'Delete your account?' });
  await waitFor(() => expect(document.activeElement).toBe(heading));
  return repo;
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => act(async () => { fireEvent.click(button(name)); });
async function sendCode() {
  await press('Email me a code');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('6-digit code')));
}
async function remove(code = FAKE_CODE) {
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: code } });
  await press('Delete account');
}

beforeEach(() => window.history.replaceState(null, '', '/settings'));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
});

describe('Delete account', () => {
  it('CREW-14 is in Settings, says what goes with how many Ventures and Crews, and Keep my account changes nothing', async () => {
    const repo = await openIt([venture('old', 'Dim sum', '2020-01-01')], (r) => { r.deletion.crews = 2; });
    expect(await screen.findByText('Your answers and spots in 2 other Crews')).toBeTruthy();
    expect(screen.getByText('The Venture you planned, for your Crew too')).toBeTruthy();
    await press('Keep my account');
    await waitFor(() => expect(document.activeElement).toBe(button('Delete account')));
    expect(repo.calls).not.toContain('startDeletion');
  });

  it('CREW-14 cancels active Ventures together, bookings listed first, then offers Let your Crew know', async () => {
    const repo = await openIt([venture('a', 'Cabin weekend', '2099-03-12', booked), venture('b', 'Taco night'), venture('old', 'Dim sum', '2020-01-01')]);
    expect(screen.queryByLabelText(/Dim sum/)).toBeNull();
    expect(screen.getByText('Booked: Pine Ridge cabin')).toBeTruthy();
    expect(screen.getByText('Bookings aren’t cancelled for you. Cancel them where you booked.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Email me a code' })).toBeNull();
    await press('Cancel 2 Ventures');
    expect(repo.rows.get('a')!.cancelled_at && repo.rows.get('b')!.cancelled_at).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Let your Crews know' })).toBeTruthy();
    expect(button('Share: Cabin weekend')).toBeTruthy();
    // Telling them can be skipped.
    expect(button('Email me a code')).toBeTruthy();
  });

  it('CREW-14 can cancel one at a time, and names any that didn’t cancel while the rest stay cancelled', async () => {
    const repo = await openIt([venture('a', 'Cabin weekend'), venture('b', 'Taco night'), venture('c', 'Dawn patrol')]);
    fireEvent.click(screen.getByLabelText(/Taco night/));
    fireEvent.click(screen.getByLabelText(/Dawn patrol/));
    await press('Cancel 1 Venture');
    expect(repo.rows.get('a')!.cancelled_at).toBeTruthy();
    expect(repo.rows.get('b')!.cancelled_at).toBeFalsy();
    fireEvent.click(screen.getByLabelText(/Taco night/));
    fireEvent.click(screen.getByLabelText(/Dawn patrol/));
    const save = repo.saveVenture;
    repo.saveVenture = async (t, v) => { if (t.id === 'b') throw new Error('offline'); return save(t, v); };
    await press('Cancel 2 Ventures');
    expect((await screen.findByRole('alert')).textContent).toBe('1 cancelled. Taco night didn’t cancel. Check your connection and try again.');
    expect(repo.rows.get('c')!.cancelled_at).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Email me a code' })).toBeNull();
  });

  it('CREW-14 a Venture the server still counts as active comes back to be cancelled', async () => {
    const repo = await openIt([venture('a', 'Dim sum', '2020-01-01')]);
    repo.deleteAccount = async () => ({ outcome: 'active', ventures: [{ id: 'a', title: 'Dim sum' }] });
    await sendCode();
    await remove();
    expect(await screen.findByLabelText(/Dim sum/)).toBeTruthy();
    expect(button('Cancel 1 Venture')).toBeTruthy();
  });

  it('CREW-14 asks the server before sending the code, and a wrong or old code deletes nothing', async () => {
    const repo = await openIt();
    await sendCode();
    expect(repo.calls.slice(-2)).toEqual(['startDeletion', `sendCode ${user.email}`]);
    await remove('12');
    expect(screen.getByRole('alert').textContent).toBe('Enter the 6-digit code from the email.');
    await remove('999999');
    expect(screen.getByRole('alert').textContent).toBe('That code didn’t work, so nothing was deleted. Check the newest email.');
    expect(repo.calls).not.toContain('deleteAccount');
    repo.deletion.asked = false;
    await remove();
    expect(screen.getByRole('alert').textContent).toBe('That code is too old, so nothing was deleted. Send a new one.');
    expect(repo.deletion.status).toBeNull();
    expect(repo.calls).not.toContain('signOut');
  });

  it('CREW-14 a failure before it’s accepted changes nothing, and trying again doesn’t need another code', async () => {
    const repo = await openIt();
    await sendCode();
    repo.failNext = true;
    await remove();
    expect(screen.getByRole('alert').textContent).toBe('We couldn’t reach ifcancan. Check your connection and try again.');
    expect(repo.deletion.status).toBeNull();
    await press('Delete account');
    expect(await screen.findByRole('heading', { name: 'We’re deleting your account.' })).toBeTruthy();
    expect(repo.calls.filter((c) => c.startsWith('verifyCode'))).toHaveLength(1);
  });

  it('CREW-14 an answer lost after it was accepted still ends signed out, on the same request', async () => {
    const repo = await openIt();
    await sendCode();
    const real = repo.deleteAccount;
    repo.deleteAccount = async (r, a) => { await real(r, a); throw new Error('Failed to fetch'); };
    await remove();
    expect(await screen.findByRole('heading', { name: 'We’re deleting your account.' })).toBeTruthy();
    expect(repo.calls).toContain('signOut');
  });

  it('CREW-14 says deleted only once the server does, through a reload and when it’s late', async () => {
    const repo = await openIt();
    await sendCode();
    vi.useFakeTimers();
    await remove();
    const says = () => screen.getByRole('heading', { level: 1 }).textContent;
    expect(says()).toBe('We’re deleting your account.');
    repo.deletion.status = 'late';
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByText(/^It’s taking longer than usual\./)).toBeTruthy();
    cleanup();
    render(<StoreProvider repo={repo}><App /></StoreProvider>);
    expect(says()).toBe('We’re deleting your account.');
    repo.deletionStatus = async () => { throw new Error('offline'); };
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(says()).toBe('We’re deleting your account.');
    repo.deletionStatus = async () => 'done';
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(says()).toBe('Your account is deleted.');
    await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Back to Home' })); });
    expect(screen.queryByText('Your account is deleted.')).toBeNull();
    expect(sessionStorage.getItem('orivoir:deletion')).toBeNull();
  });

  it('CREW-14 answers given here without logging in stay unless chosen, and this browser forgets the rest', async () => {
    const invitation = { title: 'Beach day', planner: 'Kai', timeZone: 'UTC', lengthNights: null, optInBy: null, state: 'open' as const, limit: 8, mine: null, runs: [], dated: null, rsvpBy: null, rsvpOpen: false };
    const member = (token: string, name: string, account?: string) => ({ id: token, token, name, days: [], requestKey: token, account });
    for (const [g, t] of [['one', 't1'], ['two', 't2'], ['linked', 't3']]) localStorage.setItem(`atlas:response:${g}`, t);
    localStorage.setItem('orivoir:packed:["a","m","i"]', '1');
    localStorage.setItem('orivoir:packed:["other","m","i"]', '1');
    localStorage.setItem('atlas:calendar:a', 'secret');
    localStorage.setItem('atlas:nudge:a', 'x');
    localStorage.setItem('atlas:draft:v1', '{}');
    const repo = await openIt([venture('a', 'Dim sum', '2020-01-01')], (r) => {
      r.crew.set('one', { invitation, members: [member('t1', 'Maya')] });
      r.crew.set('two', { invitation: { ...invitation, title: 'Game night' }, members: [member('t2', 'M')] });
      r.crew.set('linked', { invitation, members: [member('t3', 'Maya', user.id)] });
    });
    const first = await screen.findByLabelText(/Also delete Maya’s answer/) as HTMLInputElement;
    const second = screen.getByLabelText(/Also delete M’s answer/) as HTMLInputElement;
    expect([first.checked, second.checked]).toEqual([false, false]);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.click(first);
    await sendCode();
    await remove();
    await screen.findByRole('heading', { name: 'We’re deleting your account.' });
    expect(repo.deletion.answers).toEqual(['t1']);
    expect(Object.keys(localStorage).filter((k) => /response|packed|draft|calendar|nudge/.test(k)).sort()).toEqual(['atlas:response:two', 'orivoir:packed:["other","m","i"]']);
  });
});
