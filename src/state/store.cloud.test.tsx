import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo, FAKE_CODE, type FakeRepo } from '../cloud/fakeRepo';
import { createTrip } from '../domain/factory';
import { loadLocal } from '../storage/local';
import { StoreProvider, useStore } from './store';

let store: ReturnType<typeof useStore>;
function Grab() {
  store = useStore();
  return null;
}

async function mount(repo: FakeRepo | null) {
  render(
    <StoreProvider repo={repo}>
      <Grab />
    </StoreProvider>,
  );
  await act(async () => {}); // the saved sign-in check
}

function venture(name: string) {
  return createTrip({
    name,
    destination: name,
    region: '',
    timeZone: 'America/New_York',
    currency: 'USD',
    budgetTotal: 300,
    adults: 2,
    children: 0,
    flexibility: '',
    dateOptions: [],
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('M1 store with an account', () => {
  it('M1 reports browser-only mode when the build has no Supabase project', async () => {
    await mount(null);
    expect(store.cloud).toEqual({ mode: 'off' });
    const trip = venture('Picnic');
    await act(() => store.launchTrip(trip));
    expect(store.data.trips.map((t) => t.id)).toEqual([trip.id]);
    expect(loadLocal().ok && loadLocal()).toMatchObject({ data: { trips: [{ id: trip.id }] } });
  });

  it('M1 refuses to launch into the cloud while signed out', async () => {
    const repo = fakeRepo();
    await mount(repo);
    expect(store.cloud).toMatchObject({ mode: 'on', checking: false, user: null });
    await expect(store.launchTrip(venture('Picnic'))).rejects.toThrow('Sign in to launch this Venture.');
    expect(repo.rows.size).toBe(0);
  });

  it('M1 signs in with the emailed code and loads the account’s Ventures', async () => {
    const repo = fakeRepo();
    await mount(repo);
    await act(() => store.sendCode('dot@example.test'));
    await expect(store.verifyCode('dot@example.test', '000000')).rejects.toThrow("That code didn't work");
    await act(() => store.verifyCode('dot@example.test', FAKE_CODE));
    expect(store.cloud).toMatchObject({ mode: 'on', user: { email: 'dot@example.test' } });
    expect(repo.calls).toContain('listVentures');
  });

  it('M1 launches into the account, never into browser storage, and a retry returns the same Venture', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    const trip = venture('Lake day');
    repo.failNext = true;
    await expect(store.launchTrip(trip)).rejects.toThrow('Failed to fetch');
    await act(() => store.launchTrip(trip));
    await act(() => store.launchTrip(trip));
    expect([...repo.rows.keys()]).toEqual([trip.id]);
    expect(store.data.trips.map((t) => t.id)).toEqual([trip.id]);
    expect(repo.rows.get(trip.id)!.launched_at).not.toBeNull();
    const saved = loadLocal();
    expect(saved.ok && saved.data.trips).toEqual([]);
  });

  it('M1 saves planning-tab edits to the account after a pause, and keeps browser Ventures local', async () => {
    vi.useFakeTimers();
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    const cloudTrip = venture('Cloud');
    const localTrip = venture('Local');
    await act(() => store.launchTrip(cloudTrip));
    act(() => store.addTrip(localTrip));
    act(() => store.updateTrip(cloudTrip.id, (t) => ({ ...t, notes: 'Bring blankets' })));
    act(() => store.updateTrip(cloudTrip.id, (t) => ({ ...t, budgetTotal: 450 })));
    act(() => store.updateTrip(localTrip.id, (t) => ({ ...t, notes: 'Only here' })));
    expect(repo.calls.filter((c) => c.startsWith('saveVenture'))).toEqual([]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(repo.calls.filter((c) => c.startsWith('saveVenture'))).toEqual([`saveVenture ${cloudTrip.id}`]);
    const row = repo.rows.get(cloudTrip.id)!;
    expect(row.planning_data.notes).toBe('Bring blankets');
    expect(row.budget_amount).toBe(450);
    expect(repo.rows.has(localTrip.id)).toBe(false);
    const saved = loadLocal();
    expect(saved.ok && saved.data.trips.map((t) => [t.id, t.notes])).toEqual([[localTrip.id, 'Only here']]);
    expect(store.localData.trips).toHaveLength(1);
    expect(store.data.trips.map((t) => t.name)).toEqual(['Cloud', 'Local']);
  });

  it('M1 keeps an unsaved change on screen and retries it with Try again', async () => {
    vi.useFakeTimers();
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    const trip = venture('Retry');
    await act(() => store.launchTrip(trip));
    repo.failNext = true;
    act(() => store.updateTrip(trip.id, (t) => ({ ...t, notes: 'v2' })));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(store.cloud).toMatchObject({ error: expect.stringContaining('Your change is still on this screen.') });
    expect(store.data.trips[0].notes).toBe('v2');
    await act(() => store.refreshCloud());
    expect(store.cloud).toMatchObject({ error: null });
    expect(repo.rows.get(trip.id)!.planning_data.notes).toBe('v2');
  });

  it('M1 signing out removes the account’s Ventures from this screen and leaves browser ones', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    await act(() => store.launchTrip(venture('Cloud')));
    act(() => store.addTrip(venture('Local')));
    await act(() => store.signOut());
    expect(store.cloud).toMatchObject({ user: null });
    expect(store.data.trips.map((t) => t.name)).toEqual(['Local']);
    expect(repo.rows.size).toBe(1);
  });

  it('M1 deletes a cloud Venture from the account', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    const trip = venture('Gone');
    await act(() => store.launchTrip(trip));
    await act(async () => store.deleteTrip(trip.id));
    expect(repo.rows.size).toBe(0);
    expect(store.data.trips).toEqual([]);
  });
});
