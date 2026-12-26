import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FAKE_CODE } from '../cloud/fakeRepo';
import { mountCloud } from './cloudTestSetup';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function startAutosave() {
  const { repo, result, trip } = await mountCloud();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const save = repo.saveVenture;
  const writes = vi.spyOn(repo, 'saveVenture').mockImplementationOnce(async (snapshot, version) => {
    await gate;
    return save(snapshot, version);
  });
  const edit = (notes: string) => act(() => result.current.updateTrip(trip.id, (t) => ({ ...t, notes })));
  edit('First');
  act(() => { window.dispatchEvent(new Event('pagehide')); });
  expect(writes).toHaveBeenCalledTimes(1);
  return { repo, result, release, writes, edit, trip };
}

it('M1 sign-out joins the active autosave and drains edits made while waiting', async () => {
  const { repo, result, release, writes, edit, trip } = await startAutosave();
  let leaving!: Promise<void>;
  await act(async () => { leaving = result.current.signOut(); });
  expect(repo.calls).not.toContain('signOut');
  edit('Latest');
  act(() => { window.dispatchEvent(new Event('pagehide')); });
  expect(writes).toHaveBeenCalledTimes(1);
  await act(async () => {
    release();
    await leaving;
  });
  expect(writes.mock.calls.map(([t]) => t.notes)).toEqual(['First', 'Latest']);
  expect(repo.rows.get(trip.id)?.planning_data.notes).toBe('Latest');
  expect(repo.calls.at(-1)).toBe('signOut');
});

it('M1 a failed autosave blocks sign-out and leaves the latest edit available for retry', async () => {
  const { repo, result, release, writes, edit, trip } = await startAutosave();
  repo.failNext = true;
  edit('Retry me');
  await act(async () => {
    const leaving = result.current.signOut();
    release();
    await expect(leaving).rejects.toThrow('Some changes haven’t saved');
  });
  expect(repo.calls).not.toContain('signOut');
  expect(writes).toHaveBeenCalledTimes(1);
  expect(result.current.cloud).toMatchObject({ saving: false, user: { id: 'u1' } });
  expect(result.current.data.trips[0].notes).toBe('Retry me');
  await act(() => result.current.signOut());
  expect(repo.rows.get(trip.id)?.planning_data.notes).toBe('Retry me');
  expect(repo.calls.at(-1)).toBe('signOut');
});

it('M1 an old save failure and pending sign-out stay with their original account', async () => {
  const { repo, result, release } = await startAutosave();
  let leaving!: Promise<void>;
  await act(async () => { leaving = result.current.signOut(); });
  await act(() => result.current.verifyCode('other@example.test', FAKE_CODE));
  repo.failNext = true;
  await act(async () => {
    release();
    await leaving;
  });
  expect(repo.calls).not.toContain('signOut');
  expect(result.current.cloud).toMatchObject({ saving: false, error: null, user: { email: 'other@example.test' } });
});
