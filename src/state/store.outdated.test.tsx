import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountCloud } from './cloudTestSetup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

/** A signed-in planner's tab, plus `elsewhere`, a change saved from another tab or device. */
async function setup() {
  const mounted = await mountCloud();
  const { repo, result, trip } = mounted;
  const edit = (name: string) => act(() => result.current.updateTrip(trip.id, (t) => ({ ...t, name })));
  const save = () => act(() => result.current.savePending());
  const elsewhere = (name: string) => repo.saveVenture({ ...trip, name });
  const shown = () => result.current.data.trips[0]?.name;
  const replaced = () => (result.current.cloud.mode === 'on' ? result.current.cloud.replaced : undefined);
  return { ...mounted, edit, save, elsewhere, shown, replaced };
}

it('LAUNCH-03 an older tab never saves over a newer version: it shows that version and says so', async () => {
  const { repo, result, trip, edit, save, elsewhere, shown, replaced } = await setup();
  await elsewhere('Other device');
  edit('Older tab');
  await save();
  expect(repo.rows.get(trip.id)?.title).toBe('Other device');
  expect(shown()).toBe('Other device');
  expect(replaced()).toEqual({ title: 'Other device', deleted: false });
  expect(result.current.cloud).toMatchObject({ error: null, saving: false });
  // The next edit starts from the newer version, so it saves. The notice stays until it's read.
  edit('Agreed');
  await save();
  expect(repo.rows.get(trip.id)?.title).toBe('Agreed');
  expect(replaced()).not.toBeNull();
  act(() => result.current.dismissReplaced());
  expect(replaced()).toBeNull();
});

it('M1 one tab saving again and again is never refused by its own saves', async () => {
  const { repo, trip, edit, save, replaced } = await setup();
  for (const name of ['One', 'Two', 'Three']) {
    edit(name);
    await save();
  }
  expect(repo.rows.get(trip.id)?.title).toBe('Three');
  expect(replaced()).toBeNull();
});

it('M1 a save whose answer was lost doesn’t count as someone else’s change', async () => {
  const { repo, trip, edit, save, replaced } = await setup();
  const real = repo.saveVenture;
  vi.spyOn(repo, 'saveVenture').mockImplementationOnce(async (...args) => {
    await real(...args);
    throw new Error('Failed to fetch');
  });
  edit('Reached the account');
  await save();
  edit('And then more');
  await save();
  expect(repo.rows.get(trip.id)?.title).toBe('And then more');
  expect(replaced()).toBeNull();
});

it('LAUNCH-03 a list read during an edit doesn’t let the older edit through', async () => {
  const { repo, trip, result, edit, save, elsewhere, replaced } = await setup();
  await elsewhere('Other device');
  edit('Older tab');
  await act(() => result.current.reloadVentures());
  expect(result.current.data.trips[0].name).toBe('Older tab');
  await save();
  expect(repo.rows.get(trip.id)?.title).toBe('Other device');
  expect(replaced()).not.toBeNull();
});

it('DATE-03 a change that waits for its save says to review it when the Venture had moved on', async () => {
  const { repo, result, trip, elsewhere, shown } = await setup();
  await elsewhere('Other device');
  const current = result.current.data.trips[0];
  await act(() => expect(result.current.saveChange(current, (t) => ({ ...t, name: 'Older tab' })))
    .rejects.toThrow('This Venture changed. Review it and try again.'));
  expect(repo.rows.get(trip.id)?.title).toBe('Other device');
  expect(shown()).toBe('Other device');
});

it('M1 an edit to a Venture deleted elsewhere removes it here and says so, instead of failing forever', async () => {
  const { repo, result, trip, edit, save, replaced } = await setup();
  repo.rows.delete(trip.id);
  edit('Older tab');
  await save();
  expect(result.current.data.trips).toEqual([]);
  expect(replaced()).toEqual({ title: 'Older tab', deleted: true });
  expect(result.current.cloud).toMatchObject({ error: null });
});

it('M1 signing out stops once if the last change wasn’t saved, so the notice is seen', async () => {
  const { repo, result, edit, elsewhere } = await setup();
  await elsewhere('Other device');
  edit('Older tab');
  await act(() => expect(result.current.signOut()).rejects.toThrow('Your last change wasn’t saved.'));
  expect(repo.calls).not.toContain('signOut');
  await act(() => result.current.signOut());
  expect(repo.calls).toContain('signOut');
});

it('M1 a window that comes back into use takes the newer version before anyone types', async () => {
  const { elsewhere, shown } = await setup();
  await elsewhere('Other window');
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 5000);
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  expect(shown()).toBe('Other window');
});
