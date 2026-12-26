import { boardEntries, createDecision } from '../domain/board';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo, FAKE_CODE, type FakeRepo } from '../cloud/fakeRepo';
import { createTrip, emptyData } from '../domain/factory';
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

  it('saves board updates to the correct account or local store and restores both after re-opening', async () => {
    vi.useFakeTimers();
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    const account = venture('Account dinner');
    const local = venture('Local dinner');
    await act(() => store.launchTrip(account));
    act(() => store.addTrip(local));
    act(() => {
      store.dispatchBoard(account.id, createDecision('food', 0, '', 'Picnic', true));
      store.updateTrip(account.id, t => ({ ...t, planningHeadcount: 7 }));
      store.dispatchBoard(local.id, createDecision('activities', 0, '', 'Hike', true));
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(repo.rows.get(account.id)?.planning_headcount).toBe(7);
    expect(repo.rows.has(local.id)).toBe(false);
    expect(store.localData.trips.map(t => t.id)).toEqual([local.id]);
    cleanup();
    await mount(repo);
    const restored = (id: string) => boardEntries(store.data.trips.find(t => t.id === id)!)[0].chosen?.name;
    expect(restored(account.id)).toBe('Picnic');
    expect(restored(local.id)).toBe('Hike');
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

  it('M1 saves a waiting edit as soon as the tab is hidden, without the pause', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    const trip = venture('Cloud');
    await act(() => store.launchTrip(trip));
    act(() => store.updateTrip(trip.id, (t) => ({ ...t, notes: 'Last words' })));
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    visibility.mockRestore();
    expect(repo.rows.get(trip.id)!.planning_data.notes).toBe('Last words');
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

describe('M1 part 3: importing Ventures saved in this browser (D9)', () => {
  function seedLocal(...trips: ReturnType<typeof venture>[]) {
    localStorage.setItem(
      'atlas:data:v1',
      JSON.stringify({ schemaVersion: 1, profile: emptyData().profile, trips, updatedAt: '2026-01-01T00:00:00.000Z' }),
    );
  }

  it('M1 offers only browser Ventures, and only while signed in', async () => {
    seedLocal(venture('Picnic'));
    const repo = fakeRepo();
    await mount(repo);
    expect(store.importable).toEqual([]);
    await act(() => store.verifyCode('dot@example.test', FAKE_CODE));
    expect(store.importable.map((t) => t.name)).toEqual(['Picnic']);
    expect(repo.calls.some((c) => c.startsWith('importVentures'))).toBe(false); // nothing without the Planner's tap
  });

  it('M1 imports launched, removes the browser copy only once the account confirms it, and a second import changes nothing', async () => {
    const picnic = venture('Picnic');
    const lake = venture('Lake');
    seedLocal(picnic, lake);
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    let result!: Awaited<ReturnType<typeof store.importLocal>>;
    await act(async () => {
      result = await store.importLocal();
    });
    expect(result).toEqual({ confirmedIds: [picnic.id, lake.id], added: 2 });
    expect(repo.rows.size).toBe(2);
    expect([...repo.imports.values()].map((r) => r.legacy_local_id).sort()).toEqual([picnic.id, lake.id].sort());
    expect([...repo.rows.values()].every((r) => r.launched_at !== null)).toBe(true);
    expect(store.localData.trips).toEqual([]);
    const saved = loadLocal();
    expect(saved.ok && saved.data.trips).toEqual([]);
    expect(store.data.trips.map((t) => t.name).sort()).toEqual(['Lake', 'Picnic']);
    expect(store.importable).toEqual([]);

    // The same browser data again (a Gist copy, another tab): the account keeps one of each.
    cleanup();
    seedLocal(picnic, lake);
    await mount(repo);
    await act(async () => {
      result = await store.importLocal();
    });
    expect(result).toEqual({ confirmedIds: [picnic.id, lake.id], added: 0 });
    expect(repo.rows.size).toBe(2);
    expect(store.localData.trips).toEqual([]);
  });

  it('M1 keeps every browser Venture when the import fails', async () => {
    const picnic = venture('Picnic');
    seedLocal(picnic);
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    repo.failNext = true;
    await expect(store.importLocal()).rejects.toThrow('Failed to fetch');
    expect(store.localData.trips.map((t) => t.id)).toEqual([picnic.id]);
    expect(repo.rows.size).toBe(0);
  });

  it('M1 remembers Not now for this account only', async () => {
    seedLocal(venture('Picnic'));
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await mount(repo);
    expect(store.importOfferDismissed).toBe(false);
    act(() => store.dismissImportOffer());
    expect(store.importOfferDismissed).toBe(true);
    expect(localStorage.getItem('atlas:import-offer:v1')).toBe('["u1"]');
    expect(store.importable).toHaveLength(1); // still offered in Settings
  });
});

describe('M1 part 3: Gist sync made export-only (D9)', () => {
  function gistFetch() {
    const calls: string[] = [];
    const written: string[] = [];
    const fn = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url.replace('https://api.github.com', '')}`);
      if (url.endsWith('/user')) return new Response(JSON.stringify({ login: 'dot' }));
      if (url.includes('/gists?')) return new Response(JSON.stringify([{ id: 'g1', html_url: '', files: { 'atlas-data.json': {} } }]));
      if (method === 'PATCH') {
        written.push(String(init?.body));
        return new Response('{}');
      }
      return new Response(JSON.stringify({ id: 'g1', files: { 'atlas-data.json': { content: '{}' } } }));
    });
    return { fn, calls, written };
  }

  it('M1 with account sign-in, the Gist only receives copies and is never read back', async () => {
    vi.useFakeTimers();
    const gist = gistFetch();
    vi.stubGlobal('fetch', gist.fn);
    try {
      const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
      await mount(repo);
      expect(store.gistExportOnly).toBe(true);
      await act(() => store.launchTrip(venture('Cloud')));
      await act(() => store.connectSync('github_pat_test'));
      expect(gist.calls).toEqual(['GET /user', 'GET /gists?per_page=100&page=1', 'PATCH /gists/g1']);
      expect(gist.written[0]).toContain('Cloud'); // account Ventures are in the copy too
      act(() => store.addTrip(venture('Local')));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });
      expect(gist.calls.filter((c) => c === 'GET /gists/g1')).toEqual([]);
      expect(gist.written.at(-1)).toContain('Local');
      expect(store.sync).toMatchObject({ state: 'idle' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('M1 a browser-only build keeps two-way Gist sync', async () => {
    await mount(null);
    expect(store.gistExportOnly).toBe(false);
  });
});
