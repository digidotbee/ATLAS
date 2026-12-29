import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { createTrip, duplicateTrip } from '../domain/factory';
import { StoreProvider, useVentures } from '../state/store';
import { AllTrips } from './TripList';
import { InviteCrew } from './InviteCrew';
import { framePart, framePhoto } from './photo';

vi.mock('./photo', async (real) => ({ ...await real<typeof import('./photo')>(), framePhoto: vi.fn(async () => ({ framed: new Blob(['framed']), whole: new Blob(['whole']) })) }));

/** jsdom loads no pictures, so an address that isn't "gone" loads at once. */
class LoadedImage {
  onload?: () => void;
  onerror?: () => void;
  set src(url: string) { queueMicrotask(() => (url.includes('gone') ? this.onerror : this.onload)?.()); }
}

beforeEach(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  vi.stubGlobal('Image', LoadedImage);
  URL.createObjectURL = vi.fn(() => 'blob:draft');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

const NOTICE = 'Anyone with the link can see this photo. Please leave out children and home addresses.';
const USER = { id: 'planner', email: 'dot@example.test' };

function Board({ id }: { id: string }) {
  const trip = useVentures().data.trips.find((t) => t.id === id);
  return trip ? <InviteCrew trip={trip} update={() => {}} /> : null;
}
async function board(repo: FakeRepo = fakeRepo(USER)) {
  const trip = { ...createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 1, children: 0, flexibility: '', dateOptions: [] }), groupToken: 'g-token' };
  await repo.launchVenture(trip);
  render(<StoreProvider repo={repo}><Board id={trip.id} /></StoreProvider>);
  await screen.findByRole('button', { name: 'Add a photo' });
  return { repo, trip, saved: () => repo.rows.get(trip.id)! };
}
/** Picks a photo of this size from the phone's picker, and waits for it to show. */
function pick(width = 3000, height = 4000) {
  fireEvent.change(screen.getByLabelText('Choose a photo'), { target: { files: [new File(['x'], 'crew.jpg', { type: 'image/jpeg' })] } });
  const shown = screen.getByRole('img', { name: 'Your photo as the card will show it' });
  Object.defineProperties(shown, { naturalWidth: { value: width }, naturalHeight: { value: height } });
  fireEvent.load(shown);
}
const card = () => screen.getByRole('img', { name: /^Venture card preview/ }).innerHTML;
const save = async () => {
  fireEvent.click(screen.getByRole('button', { name: /^(Add|Save) photo$/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await screen.findByRole('button', { name: 'Photo' });
};

describe('The Venture photo', () => {
  it('CREW-07 a photo is added from the card\'s window and confirmed in a dialog: who can see it is said before anything is uploaded, then the card shows it', async () => {
    const { repo, saved } = await board();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a photo' }).closest('.card-window')).toBeTruthy();
    pick();
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(repo.photos.size).toBe(0);
    expect(screen.getByRole('dialog', { name: 'Add a photo' })).toBeTruthy();
    fireEvent.change(screen.getByRole('slider', { name: 'Move' }), { target: { value: '20' } });
    await save();
    expect(framePhoto).toHaveBeenCalledWith(expect.any(File), 20);
    expect(saved().photo_path).toMatch(/^planner\/.+\.jpg$/);
    expect(saved().photo_position).toBe(20);
    await waitFor(() => expect(card()).toContain(`href="https://photos.test/${saved().photo_path}"`));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Photo' })));
  });

  it('CREW-07 focus returns to the card when the dialog closes', async () => {
    await board();
    pick();
    await save();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Photo' })));
  });

  it('CREW-07 Cancel uploads nothing, and a photo is never required', async () => {
    const { repo, saved } = await board();
    pick();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(repo.photos.size).toBe(0);
    expect(saved().photo_path).toBeNull();
    expect(card()).toContain('-screen)');
  });

  it('CREW-07 a photo the window\'s shape has nothing to move', async () => {
    await board();
    pick(3000, 2000);
    expect(screen.queryByRole('slider')).toBeNull();
  });

  it('CREW-07 Change photo, Move and Remove photo each delete the files they replace', async () => {
    const { repo, trip, saved } = await board();
    pick();
    await save();
    const first = saved().photo_path!;
    const files = () => [...repo.photos.keys()].filter((p) => !p.endsWith('-full.jpg'));

    fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
    // Nothing to save until something changes.
    expect(screen.getByRole('button', { name: 'Save photo' })).toHaveProperty('disabled', true);
    pick();
    await save();
    const second = saved().photo_path!;
    expect(second).not.toBe(first);
    await waitFor(() => expect(files()).toEqual([second]));

    // Move frames the whole photo again, from where the window was.
    fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
    const shown = await screen.findByRole('img', { name: 'Your photo as the card will show it' });
    Object.defineProperties(shown, { naturalWidth: { value: 3000 }, naturalHeight: { value: 4000 } });
    fireEvent.load(shown);
    fireEvent.change(screen.getByRole('slider', { name: 'Move' }), { target: { value: '80' } });
    await save();
    expect(saved().photo_position).toBe(80);
    await waitFor(() => expect(files()).toEqual([saved().photo_path]));

    fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    await screen.findByRole('button', { name: 'Add a photo' });
    expect(saved().photo_path).toBeNull();
    await waitFor(() => expect(repo.photos.size).toBe(0));
    expect(card()).toContain('-screen)');
    expect(trip.id).toBe(saved().id);
  });

  it('CREW-07 if the photo doesn\'t save, the card keeps what it had and says so, with the photo still ready to save', async () => {
    const { repo, saved } = await board();
    pick();
    await save();
    const first = saved().photo_path;
    fireEvent.click(screen.getByRole('button', { name: 'Photo' }));
    await screen.findByRole('img', { name: 'Your photo as the card will show it' });
    pick();
    repo.failNext = true;
    fireEvent.click(screen.getByRole('button', { name: 'Save photo' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The photo didn’t save. Check your connection and try again.');
    expect(saved().photo_path).toBe(first);
    await waitFor(() => expect(card()).toContain(first!));
    expect(repo.photos.has(first!)).toBe(true);
    expect(screen.getByRole('button', { name: 'Save photo' })).toBeTruthy();
  });

  it('CREW-07 the photo shows beside its Venture in lists, and one that can\'t load leaves the waves', async () => {
    const repo = fakeRepo(USER);
    const { trip } = await board(repo);
    pick();
    await save();
    const path = repo.rows.get(trip.id)!.photo_path!;
    cleanup();
    const { container } = render(<StoreProvider repo={repo}><AllTrips /></StoreProvider>);
    await waitFor(() => expect(container.querySelector('.venture-thumb img')?.getAttribute('src')).toBe(`https://photos.test/${path}`));
    cleanup();
    repo.photoUrl = async () => 'https://photos.test/gone';
    repo.rows.get(trip.id)!.photo_path = path.replace(/[^/]+$/, 'other.jpg');
    const again = render(<StoreProvider repo={repo}><AllTrips /></StoreProvider>);
    await waitFor(() => expect(again.container.querySelector('.venture-thumb svg')).toBeTruthy());
  });

  it('CREW-07 a copied Venture doesn\'t take the photo, whose file belongs to the first', () => {
    const trip = { ...createTrip({ name: 'Cabin', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 1, children: 0, flexibility: '', dateOptions: [] }), photoPath: 'a/b/c.jpg', photoPosition: 10 };
    expect(duplicateTrip(trip).photoPath).toBeUndefined();
  });

  it('CREW-07 the window takes the largest 3:2 part of the photo, moved along the side with room', () => {
    expect(framePart(3000, 2000, 80)).toEqual({ x: 0, y: 0, width: 3000, height: 2000 });
    expect(framePart(3000, 4000, 25)).toEqual({ x: 0, y: 500, width: 3000, height: 2000 });
    expect(framePart(4000, 2000, 100)).toEqual({ x: 1000, y: 0, width: 3000, height: 2000 });
  });
});
