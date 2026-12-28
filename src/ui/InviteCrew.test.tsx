import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { fakeRepo } from '../cloud/fakeRepo';
import { StoreProvider, useVentures, useStoreActions } from '../state/store';
import { InviteCrew, InvitePanel } from './InviteCrew';
import { proposalAvailability } from '../domain/proposal';

let saved: Trip | null = null;
function Harness({ start }: { start: Trip }) {
  const [trip, setTrip] = useState(start);
  saved = trip;
  return <InvitePanel savePending={async () => {}} saveInvitation={async (_, settings) => setTrip(t => ({ ...t, ...settings }))} trip={trip} update={(fn) => setTrip((t) => fn(t))} />;
}

afterEach(() => {
  cleanup();
  saved = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(window, 'matchMedia');
});

function launched(extra: Partial<Trip> = {}): Trip {
  const trip = createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] });
  trip.availability = proposalAvailability({ ranges: [{ start: '2030-06-04', end: '2030-06-14' }], struck: [] }, 2, '2030-05-31T18:00');
  return { ...trip, groupToken: 'g-token', ...extra };
}
function fixedDate(extra: Partial<Trip> = {}): Trip {
  const trip = createTrip({ name: 'Supper club', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2030-03-06', end: '2030-03-06', startTime: '19:00', flightPerPerson: null, flightStatus: 'estimated', notes: '' }] });
  return { ...trip, groupToken: 'g-token', ...extra };
}
function phone(share: (data: ShareData) => Promise<void>) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: (q: string) => ({ matches: q === '(pointer: coarse)', addEventListener() {}, removeEventListener() {} }) });
}
function renderPanel(trip: Trip) {
  render(<StoreProvider repo={fakeRepo()}><Harness start={trip} /></StoreProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Invite your Crew' }));
}

describe('Invite your Crew', () => {
  it('LAUNCH-04 asks for Max crew opt-ins, separate from the planning headcount', () => {
    const trip = createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] });
    render(<StoreProvider repo={fakeRepo()}><Harness start={trip} /></StoreProvider>);
    expect(screen.queryByText(/can opt in/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Invite your Crew' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Max crew opt-ins' }), { target: { value: '6' } });
    expect(saved?.maxCrewOptIns).toBe(6);
    expect(saved?.travelers).toEqual({ adults: 4, children: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Close invite' }));
    expect(screen.queryByRole('spinbutton', { name: 'Max crew opt-ins' })).toBeNull();
  });

  it.each([false, true])('LAUNCH-04 opens its fields right under the button, above the card (on Who: %s)', (onWho) => {
    render(<StoreProvider repo={fakeRepo()}>
      <InvitePanel trip={launched()} update={() => {}} onWho={onWho} saveInvitation={async () => {}} savePending={async () => {}} afterCard={<p>Under the card</p>} />
    </StoreProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Invite your Crew' }));
    const order = [screen.getByRole('button', { name: 'Close invite' }), screen.getByRole('spinbutton', { name: 'Max crew opt-ins' }),
      screen.getByRole('button', { name: 'Share' }), screen.getByRole('img', { name: /^Venture card preview/ }), screen.getByText('Under the card')];
    order.slice(1).forEach((el, i) => expect(order[i]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
  });

  it('LAUNCH-04 blocks Share until Max crew opt-ins is set', () => {
    renderPanel(launched());
    expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Max crew opt-ins' }), { target: { value: '8' } });
    expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('LAUNCH-06 on a phone, Share opens the share menu with only the group link, so chats show just the preview', async () => {
    const share = vi.fn(async () => {});
    phone(share);
    renderPanel(launched({ maxCrewOptIns: 6 }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(share).toHaveBeenCalledWith({
      title: 'Cabin weekend',
      url: `${window.location.origin}/invite/g-token`,
    });
    expect(screen.queryByRole('button', { name: 'Copy invite' })).toBeNull();
    // Sharing saves the card's theme and date order, and nothing about who it went to.
    expect(saved?.cardTheme).toBe('storm');
    expect(saved?.cardDateFormat).toMatch(/^(month|day)_first$/);
  });

  it('LAUNCH-06 on a computer, the menu leads with Copy invite, then More apps only where there is a share menu, then Email', async () => {
    renderPanel(launched({ maxCrewOptIns: 6 }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    const menu = await screen.findByRole('group', { name: 'Share your invite' });
    expect(Array.from(menu.children).map((el) => el.textContent)).toEqual(['Copy invite', 'Email']);
    const mail = within(menu).getByRole('link', { name: 'Email' }).getAttribute('href') ?? '';
    expect(decodeURIComponent(mail)).toContain('Pick the dates that work for you');
    expect(decodeURIComponent(mail)).toContain('/invite/g-token');
    cleanup();
    Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn(async () => {}) });
    renderPanel(launched({ maxCrewOptIns: 6 }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    const withApps = await screen.findByRole('group', { name: 'Share your invite' });
    expect(Array.from(withApps.children).map((el) => el.textContent)).toEqual(['Copy invite', 'More apps', 'Email']);
  });

  it('LAUNCH-06 Copy invite copies only the link and confirms', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderPanel(launched({ maxCrewOptIns: 6 }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy invite' }));
    await screen.findByText('Invite copied. Paste it into your group chat.');
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite/g-token`);
  });

  it('LAUNCH-06 a blocked clipboard shows the invite selected to copy by hand', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('blocked'); } } });
    renderPanel(launched({ maxCrewOptIns: 6 }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy invite' }));
    const box = (await screen.findByRole('textbox', { name: /Copy this invite/ })) as HTMLTextAreaElement;
    expect(box.value).toMatch(/\/invite\/g-token$/);
    expect(box.selectionStart).toBe(0);
    expect(box.selectionEnd).toBe(box.value.length);
  });

  it('CREW-08 a fixed date asks for RSVP by the first time and saves it on Share', async () => {
    renderPanel(fixedDate({ maxCrewOptIns: 6 }));
    const field = screen.getByLabelText(/RSVP by/, { selector: 'input' }) as HTMLInputElement;
    expect(field.max).toBe('2030-03-03');
    fireEvent.change(field, { target: { value: '2030-03-05' } });
    expect(screen.getByRole('alert').textContent).toMatch(/^Pick a day from/);
    expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field, { target: { value: '2030-03-02' } });
    expect(saved?.rsvpBy).toBe('2030-03-02T23:59');
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    const menu = await screen.findByRole('group', { name: 'Share your invite' });
    expect(decodeURIComponent(within(menu).getByRole('link', { name: 'Email' }).getAttribute('href') ?? ''))
      .toContain('Supper club is on: Wed, Mar 6. Count you in? Respond by Sat, Mar 2.');
  });

  it.each(['2030-03-05', ''])('CREW-08 blocks sharing when a valid RSVP by is changed to "%s"', async (day) => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-02-24T12:00:00Z'));
    renderPanel(fixedDate({ maxCrewOptIns: 6 }));
    const field = screen.getByLabelText(/RSVP by/, { selector: 'input' }) as HTMLInputElement;
    const share = screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement;
    fireEvent.change(field, { target: { value: '2030-03-02' } });
    expect(saved?.rsvpBy).toBe('2030-03-02T23:59');
    fireEvent.click(share);
    expect(await screen.findByRole('group', { name: 'Share your invite' })).toBeTruthy();

    fireEvent.change(field, { target: { value: day } });
    expect(field.value).toBe(day);
    expect(share.disabled).toBe(true);
    expect(screen.queryByRole('group', { name: 'Share your invite' })).toBeNull();
    expect(saved?.rsvpBy).toBe('2030-03-02T23:59');

    fireEvent.change(field, { target: { value: '2030-03-03' } });
    expect(share.disabled).toBe(false);
    expect(saved?.rsvpBy).toBe('2030-03-03T23:59');
  });

  it('CREW-08 a Venture today with no start time can be shared until the day ends', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-03-06T14:27:00Z'));
    const share = vi.fn(async () => {});
    phone(share);
    const trip = fixedDate({ maxCrewOptIns: 2 });
    renderPanel({ ...trip, dateOptions: trip.dateOptions.map((d) => ({ ...d, startTime: undefined })) });
    expect(screen.getByText(/^Your Crew can respond until the end of the day, /)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(saved?.rsvpBy).toBe('2030-03-06T23:59');
  });

  it('CREW-08 once the start time passes, the panel says why Share is off', () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-03-06T19:30:00Z'));
    renderPanel(fixedDate({ maxCrewOptIns: 2 }));
    expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('This Venture has started, so its link no longer takes answers.')).toBeTruthy();
    expect(screen.queryByText(/^Your Crew can respond until/)).toBeNull();
  });

  it('LAUNCH-06 without an account there is no group link to share', () => {
    renderPanel(launched({ maxCrewOptIns: 6, groupToken: undefined }));
    expect(screen.getByText('Log in to share a group link.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });

  it('CREW-07 the panel previews the Venture card as the Crew will see it', () => {
    renderPanel(launched({ maxCrewOptIns: 6 }));
    const card = screen.getByRole('img', { name: /^Venture card preview: Cabin weekend\. .*Pick your dates by / });
    expect(card.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 1200 1048');
    expect(card.innerHTML).not.toContain('g-token');
  });
});

function ConnectedPanel() {
  const { data } = useVentures();
  const { updateTrip } = useStoreActions();
  const trip = data.trips[0];
  return trip ? <InviteCrew trip={trip} update={fn => updateTrip(trip.id, fn)} /> : null;
}

async function connectedInvite() {
  const repo = fakeRepo({ id: 'planner', email: 'planner@example.test' });
  const trip = fixedDate({ maxCrewOptIns: 6 });
  await repo.launchVenture(trip);
  render(<StoreProvider repo={repo}><ConnectedPanel /></StoreProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Invite your Crew' }));
  return { repo, trip, share: screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement };
}

it('LAUNCH-06 a phone gets the link only after the latest limit and card settings commit', async () => {
  const native = vi.fn(async () => {});
  phone(native);
  const { repo, trip, share } = await connectedInvite();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const save = repo.saveVenture;
  repo.saveVenture = async t => { await gate; return save(t); };
  fireEvent.change(screen.getByLabelText('Max crew opt-ins'), { target: { value: '9' } });
  fireEvent.click(share);
  expect(share.disabled).toBe(true);
  expect(native).not.toHaveBeenCalled();
  await act(async () => release());
  expect(repo.rows.get(trip.id)).toMatchObject({ max_opt_ins: 9, card_theme: 'storm', rsvp_by: expect.any(String) });
  expect(native).toHaveBeenCalledOnce();
});

it('LAUNCH-06 failed saves keep sharing closed until the planner retries', async () => {
  const { repo, share } = await connectedInvite();
  repo.failNext = true;
  fireEvent.click(share);
  await screen.findByText(/invitation hasn’t saved/);
  expect(screen.queryByRole('group', { name: 'Share your invite' })).toBeNull();
  fireEvent.click(share);
  expect(await screen.findByRole('group', { name: 'Share your invite' })).toBeTruthy();
});

it('LAUNCH-06 changed input cancels a pending share and native refusal offers another tap', async () => {
  const native = vi.fn(async () => { throw new DOMException('Expired', 'NotAllowedError'); });
  phone(native);
  const { repo, share } = await connectedInvite();
  let release!: () => void;
  const save = repo.saveVenture;
  vi.spyOn(repo, 'saveVenture').mockImplementationOnce(async t => {
    await new Promise<void>(resolve => { release = resolve; });
    return save(t);
  });
  fireEvent.click(share);
  fireEvent.change(screen.getByLabelText('Max crew opt-ins'), { target: { value: '8' } });
  await act(async () => release());
  expect(native).not.toHaveBeenCalled();
  fireEvent.click(share);
  expect(await screen.findByRole('button', { name: 'More apps' })).toBeTruthy();
  expect(native).toHaveBeenCalledOnce();
});
