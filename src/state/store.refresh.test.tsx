import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountCloud } from './cloudTestSetup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

function deferred<T>() {
  let resolve!: (result: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

async function setup() {
  const { repo, result, trip } = await mountCloud();
  const editAndSave = () => act(() => {
    result.current.updateTrip(trip.id, (t) => ({ ...t, name: 'Edited' }));
    window.dispatchEvent(new Event('pagehide'));
  });
  return { repo, result, trip, editAndSave };
}

it('keeps the current edit on manual refresh and tab return during an outstanding save', async () => {
  const { repo, result, editAndSave } = await setup();
  const gate = deferred<void>();
  const save = repo.saveVenture;
  repo.saveVenture = async (trip) => {
    await gate.promise;
    return save(trip);
  };
  editAndSave();
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const list = vi.spyOn(repo, 'listVentures');
  let refresh!: Promise<void>;
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    refresh = result.current.refreshCloud();
  });
  expect(list).not.toHaveBeenCalled();
  expect(result.current.data.trips[0].name).toBe('Edited');
  await act(async () => {
    gate.resolve();
    await refresh;
  });
  expect(result.current.data.trips[0].name).toBe('Edited');
});

it('keeps an edit saved after a list read began and accepts subsequent fresh server changes', async () => {
  const { repo, result, trip, editAndSave } = await setup();
  const stale = await repo.listVentures();
  const gate = deferred<typeof stale>();
  const list = vi.spyOn(repo, 'listVentures').mockReturnValueOnce(gate.promise);
  let refresh!: Promise<void>;
  await act(async () => { refresh = result.current.refreshCloud(); });
  expect(list).toHaveBeenCalledOnce();
  editAndSave();
  await act(async () => {});
  expect(repo.rows.get(trip.id)?.title).toBe('Edited');
  await act(async () => {
    gate.resolve(stale);
    await refresh;
  });
  expect(result.current.data.trips[0].name).toBe('Edited');
  await repo.saveVenture({ ...trip, name: 'Other device' });
  await act(() => result.current.refreshCloud());
  expect(result.current.data.trips[0].name).toBe('Other device');
});

it('a successful but stale read cannot dismiss a failed save or drop its local edit', async () => {
  const { repo, result, editAndSave } = await setup();
  const gate = deferred<Awaited<ReturnType<typeof repo.listVentures>>>();
  vi.spyOn(repo, 'listVentures').mockReturnValueOnce(gate.promise);
  let refresh!: Promise<void>;
  await act(async () => { refresh = result.current.refreshCloud(); });
  repo.failNext = true;
  editAndSave();
  await act(async () => {});
  await act(async () => {
    gate.resolve([]);
    await refresh;
  });
  expect(result.current.data.trips[0]?.name).toBe('Edited');
  expect(result.current.cloud).toMatchObject({ error: expect.stringContaining('Your change is still on this screen.') });
});
