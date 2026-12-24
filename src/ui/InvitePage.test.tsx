import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import type { Invitation } from '../cloud/crew';
import { StoreProvider } from '../state/store';
import { InvitePage } from './InvitePage';

function withInvite(state: Invitation['state'] = 'open', limit = 6): FakeRepo {
  const repo = fakeRepo();
  repo.crew.set('g1', {
    invitation: {
      title: 'Cabin weekend', planner: 'Maya', timeZone: 'America/Los_Angeles', lengthNights: 2,
      optInBy: '2027-05-20T01:00:00Z', state, limit, mine: null, dated: null, rsvpBy: null, rsvpOpen: false,
      runs: [{ start: '2027-06-04', end: '2027-06-08' }, { start: '2027-06-10', end: '2027-06-14' }],
    },
    members: [{ id: 'm0', token: 't0', name: 'Linda', days: [], requestKey: 'k0' }],
  });
  return repo;
}
/** A fixed-date dinner: Monday, December 21, 2026, RSVP by Saturday the 19th, 11:59 PM in Los Angeles. */
function withDinner(state: Invitation['state'] = 'open', rsvpOpen = true): FakeRepo {
  const repo = fakeRepo();
  repo.crew.set('g1', {
    invitation: {
      title: 'Holiday dinner', planner: 'Dot', timeZone: 'America/Los_Angeles', lengthNights: null,
      optInBy: null, state, limit: 8, mine: null, runs: [],
      dated: { start: '2026-12-21', end: '2026-12-21' }, rsvpBy: '2026-12-20T07:59:00Z', rsvpOpen,
    },
    members: [{ id: 'm0', token: 't0', name: 'Linda', days: [], requestKey: 'k0', rsvp: 'in' }],
  });
  return repo;
}
const open = (repo: FakeRepo) => render(<StoreProvider repo={repo}><InvitePage token="g1" /></StoreProvider>);
const day = (name: RegExp) => screen.getByRole('button', { name });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('The invitation page', () => {
  it('CREW-01 shows the card, the account choices and or just answer, then joins with a name and days', async () => {
    const repo = withInvite();
    open(repo);
    expect(await screen.findByText('Maya invited you to')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cabin weekend' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Log in or sign up with email' }).getAttribute('href')).toContain('/login?next=%2Finvite%2Fg1');
    expect(screen.getByText('or just answer')).toBeTruthy();
    // CREW-06: June 9 is struck out, so it shows a red X and can't be chosen.
    expect(screen.getByRole('img', { name: /June 9, 2027, Not proposed/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Give Maya your name'), { target: { value: 'Ben' } });
    fireEvent.click(day(/June 5, 2027/));
    fireEvent.click(day(/June 7, 2027/));
    fireEvent.click(screen.getByRole('button', { name: 'Send my answer' }));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(repo.calls).toContain('joinVenture Ben 2027-06-05,2027-06-06,2027-06-07');
    expect(localStorage.getItem('atlas:response:g1')).toBe('t2');
  });

  it('CREW-01 a saved answer shows Saved under the buttons until the next change', async () => {
    const repo = withInvite();
    open(repo);
    fireEvent.change(await screen.findByLabelText('Give Maya your name'), { target: { value: 'Ben' } });
    fireEvent.click(day(/June 5, 2027/));
    fireEvent.click(day(/June 7, 2027/));
    expect(screen.queryByText(/can see your answer/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send my answer' }));
    const note = (await screen.findByText(/Maya can see your answer\./)).closest('p')!;
    expect(note.getAttribute('role')).toBe('status');
    expect(note.textContent).toBe('Saved. Maya can see your answer.');
    // Under the buttons, where a phone already is, and above the private link.
    const after = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(after(screen.getByRole('button', { name: 'None of these work' }), note)).toBe(true);
    expect(after(note, screen.getByRole('button', { name: 'Manage my response' }))).toBe(true);
    // A new tap is a draft, so Saved goes until that change saves too.
    fireEvent.click(day(/June 10, 2027/));
    expect(screen.queryByText(/can see your answer/)).toBeNull();
    fireEvent.click(day(/^None of these work$/));
    expect(await screen.findByText(/Maya can see your answer\./)).toBeTruthy();
    expect(repo.calls).toContain('submitAvailability ');
  });

  it('CREW-01 a save that fails shows no Saved', async () => {
    const repo = withInvite();
    localStorage.setItem('atlas:response:g1', 't0');
    repo.submitAvailability = async () => ({ outcome: 'closed' });
    open(repo);
    await screen.findByText('Responding as');
    fireEvent.click(day(/^None of these work$/));
    expect((await screen.findByRole('alert')).textContent).toMatch(/wasn’t saved/);
    expect(screen.queryByText(/can see your answer/)).toBeNull();
  });

  it('CREW-07 the browser tab names the Venture, though link previews get no title', async () => {
    document.title = '';
    open(withInvite());
    expect(await screen.findByText('Maya invited you to')).toBeTruthy();
    // The title is set in an effect, which can run just after the card is on screen.
    await waitFor(() => expect(document.title).toBe('Cabin weekend · ORIVOIR'));
  });

  it('CREW-01 submitting without a name asks for one; a name in use offers an initial', async () => {
    const repo = withInvite();
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'None of these work' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Add your name/);
    fireEvent.change(screen.getByLabelText('Give Maya your name'), { target: { value: 'linda' } });
    fireEvent.click(screen.getByRole('button', { name: 'None of these work' }));
    expect(await screen.findByText(/already called linda/)).toBeTruthy();
    // Keeping the name anyway joins as a separate member.
    fireEvent.click(screen.getByRole('button', { name: 'None of these work' }));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(repo.calls).toContain('joinVenture linda ');
  });

  it('CREW-02 reopening the link in the same browser restores my entry', async () => {
    const repo = withInvite();
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Linda')).toBeTruthy();
    expect(screen.getByText('Responding as')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manage my response' })).toBeTruthy();
  });

  it('CREW-02 restores the most recent saved dates if voting closes while editing', async () => {
    const repo = withInvite();
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    await screen.findByText('Responding as');
    fireEvent.click(day(/June 5, 2027/));
    fireEvent.click(day(/June 6, 2027/));
    fireEvent.click(day(/^Save my answer$/));
    await screen.findByRole('button', { name: 'Save my answer' });
    expect(repo.crew.get('g1')!.members[0].days).toEqual(['2027-06-05', '2027-06-06']);

    repo.submitAvailability = async () => ({ outcome: 'closed' });
    fireEvent.click(day(/June 5, 2027/)); // remove a previously saved day
    fireEvent.click(day(/June 8, 2027/)); // start an unfinished range
    fireEvent.click(day(/^Save my answer$/));

    expect((await screen.findByRole('alert')).textContent).toMatch(/voting has closed/i);
    expect(screen.getByRole('img', { name: /June 5, 2027, can make it/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /June 8, 2027, proposed/ })).toBeTruthy();
    expect((day(/^Save my answer$/) as HTMLButtonElement).disabled).toBe(true);
    expect((day(/^None of these work$/) as HTMLButtonElement).disabled).toBe(true);
  });

  it.each(['closed', 'full', 'not_open'] as const)('CREW-02 rejects a %s reply when updating through an account', async (outcome) => {
    const repo = withInvite();
    repo.crew.get('g1')!.invitation.mine = { name: 'Linda', days: ['2027-06-05'], rsvp: null };
    repo.joinVenture = async () => outcome === 'full' ? { outcome, limit: 6 } : { outcome };
    open(repo);
    await screen.findByText('Responding as');
    fireEvent.click(day(/^None of these work$/));
    expect((await screen.findByRole('alert')).textContent).toMatch(/wasn’t saved/);
    expect(screen.getByRole('img', { name: /June 5, 2027, can make it/ })).toBeTruthy();
  });

  it('DATE-04 a rejected RSVP change keeps the confirmed RSVP', async () => {
    const repo = withDinner();
    localStorage.setItem('atlas:response:g1', 't0');
    repo.submitRsvp = async () => ({ outcome: 'closed' });
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Can’t make it' }));
    expect((await screen.findByRole('alert')).textContent).toBe('RSVPs have closed.');
    expect((screen.getByRole('button', { name: 'Count me in', pressed: true }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('CREW-04 a full Venture shows the departure screen', async () => {
    open(withInvite('full', 6));
    expect(await screen.findByText('This Venture has departed.')).toBeTruthy();
    expect(screen.getByText(/All 6 spots are filled/)).toBeTruthy();
    expect(screen.queryByLabelText('Give Maya your name')).toBeNull();
  });

  it('DATE-04 a fixed date shows its date and RSVP by on the card, and Count me in joins with a name', async () => {
    const repo = withDinner();
    open(repo);
    expect(await screen.findByText('Dot invited you to')).toBeTruthy();
    expect(screen.getByText('Mon, Dec 21')).toBeTruthy();
    expect(screen.getByText('Count you in? Respond by: Sat, Dec 19')).toBeTruthy();
    expect(screen.queryByText('This Venture has departed.')).toBeNull();
    // No dates to pick: one tap answers for the whole Venture (D6).
    expect(screen.queryByRole('button', { name: 'Send my answer' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Give Dot your name'), { target: { value: 'Ben' } });
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(repo.calls).toContain('rsvpVenture Ben in');
    expect(localStorage.getItem('atlas:response:g1')).toBe('t2');
    expect(screen.getByRole('button', { name: 'Count me in' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Can’t make it' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('DATE-04 Saved says what the Planner sees for each RSVP', async () => {
    const repo = withDinner();
    open(repo);
    fireEvent.change(await screen.findByLabelText('Give Dot your name'), { target: { value: 'Ben' } });
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    expect((await screen.findByText(/Dot can see you’re in\./)).closest('p')!.textContent).toBe('Saved. Dot can see you’re in.');
    fireEvent.click(screen.getByRole('button', { name: 'Can’t make it' }));
    expect((await screen.findByText(/Dot can see you can’t make it\./)).closest('p')!.textContent).toBe('Saved. Dot can see you can’t make it.');
  });

  it('CREW-04 Can’t make it is an answer too, and needs a name first', async () => {
    const repo = withDinner();
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Can’t make it' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Add your name/);
    fireEvent.change(screen.getByLabelText('Give Dot your name'), { target: { value: 'Cora' } });
    fireEvent.click(screen.getByRole('button', { name: 'Can’t make it' }));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(repo.calls).toContain('rsvpVenture Cora out');
  });

  it('DATE-04 reopening the link restores my RSVP, and I can change it until RSVP by', async () => {
    const repo = withDinner();
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Linda')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Count me in' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Can’t make it' }));
    await screen.findByRole('button', { name: 'Can’t make it', pressed: true });
    expect(repo.calls).toContain('submitRsvp out');
    expect(repo.crew.get('g1')!.members[0].rsvp).toBe('out');
  });

  it('DATE-04 after RSVP by, my answer shows but can’t change, and newcomers see the departure screen', async () => {
    const repo = withDinner('closed', false);
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Linda')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Count me in' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Can’t make it' }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    localStorage.clear();
    open(withDinner('closed', false));
    expect(await screen.findByText('This Venture has departed.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Count me in' })).toBeNull();
  });

  it('CREW-08 after RSVP by, someone who never answered sees the departure screen, even while new people can join', async () => {
    const repo = withDinner('open');
    Object.assign(repo.crew.get('g1')!.members[0], { rsvp: null, lapsed: true });
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByRole('heading', { name: 'This Venture has departed.' })).toBeTruthy();
    expect(screen.getByText('RSVPs closed before you answered. Ask Dot to let you back in.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Count me in' })).toBeNull();
    expect(screen.queryByText(/Count you in|Already answered/)).toBeNull();
  });

  it('CREW-08 a signed-in member who missed RSVP by sees the same screen from the group link', async () => {
    const repo = withDinner('open');
    repo.crew.get('g1')!.invitation.lapsed = true;
    open(repo);
    expect(await screen.findByText('RSVPs closed before you answered. Ask Dot to let you back in.')).toBeTruthy();
  });

  it('CREW-08 answering from a page left open past RSVP by shows the departure screen', async () => {
    const repo = withDinner();
    const linda = repo.crew.get('g1')!.members[0];
    linda.rsvp = null;
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    const yes = await screen.findByRole('button', { name: 'Count me in' });
    Object.assign(linda, { lapsed: true });
    fireEvent.click(yes);
    expect(await screen.findByText('This Venture has departed.')).toBeTruthy();
    expect(linda.rsvp).toBeNull();
  });

  it('CREW-08 someone let back in can RSVP from their own link after RSVP by', async () => {
    const repo = withDinner('closed', false);
    const linda = repo.crew.get('g1')!.members[0];
    Object.assign(linda, { rsvp: null, letBackIn: true });
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Dot let you back in. You can answer until it starts.')).toBeTruthy();
    // The card's deadline has passed, so it isn't shown to them.
    expect(screen.queryByText(/Respond by/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    await screen.findByRole('button', { name: 'Count me in', pressed: true });
    expect(linda.rsvp).toBe('in');
  });

  it.each([
    ['lock', 'This Venture has departed.', /^Maya has locked the date, so joining has closed\.$/],
    ['cutoff', 'Nothing ventured, nothing gained…', /^The time to opt in has passed\. Ask Maya if there’s still room\.$/],
  ] as const)('DATE-03 the departure screen says how joining closed: %s', async (closedReason, heading, line) => {
    const repo = withInvite('closed');
    Object.assign(repo.crew.get('g1')!.invitation, { closedReason, dated: { start: '2027-06-11', end: '2027-06-13' }, rsvpBy: '2027-05-28T06:59:00Z', rsvpOpen: true });
    open(repo);
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
    expect(screen.getByText(line)).toBeTruthy();
    expect(screen.getByText(/^Already answered\?/)).toBeTruthy();
    expect(screen.queryByLabelText('Give Maya your name')).toBeNull();
    // The card says the dates are set, without asking someone who can't join to RSVP.
    expect(screen.getByText('The dates are set.')).toBeTruthy();
    expect(screen.queryByText(/Count you in|Respond by|RSVP by/)).toBeNull();
  });

  /** The Planner locks June 11–13 while a page is open. */
  function lockWhileOpen(repo: FakeRepo) {
    const v = repo.crew.get('g1')!;
    v.invitation = { ...v.invitation, state: 'closed', closedReason: 'lock', runs: [], dated: { start: '2027-06-11', end: '2027-06-13' }, rsvpBy: '2027-05-28T06:59:00Z', rsvpOpen: true };
    repo.submitAvailability = async () => ({ outcome: 'closed' });
    repo.joinVenture = async () => ({ outcome: 'closed' });
  }

  it('CREW-04 a first answer from a page left open meets a date locked before anyone answered, and can RSVP to it', async () => {
    const repo = withInvite();
    open(repo);
    fireEvent.change(await screen.findByLabelText('Give Maya your name'), { target: { value: 'Noor' } });
    lockWhileOpen(repo);
    Object.assign(repo.crew.get('g1')!.invitation, { state: 'open', closedReason: null });
    fireEvent.click(day(/^None of these work$/));
    expect((await screen.findByRole('alert')).textContent).toBe('Maya locked the date, so your days weren’t saved. Can you make it?');
    expect(screen.queryByText('This Venture has departed.')).toBeNull();
    expect((screen.getByLabelText('Give Maya your name') as HTMLInputElement).value).toBe('Noor');
    expect(screen.getByRole('button', { name: 'Count me in' })).toBeTruthy();
  });

  it('DATE-04 saving days from a page left open shows the locked date, and Count me in updates the same entry', async () => {
    const repo = withInvite();
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    await screen.findByText('Responding as');
    lockWhileOpen(repo);
    fireEvent.click(day(/^None of these work$/));
    expect((await screen.findByRole('alert')).textContent).toBe('Maya locked the date, so your new days weren’t saved. Can you make it?');
    expect(screen.getByText('Fri, Jun 11 – Sun, Jun 13').querySelector('svg')).toBeTruthy();
    expect(screen.getByText('The dates are set. RSVP by Thu, May 27')).toBeTruthy();
    fireEvent.click(day(/^Count me in$/));
    await screen.findByRole('button', { name: 'Count me in', pressed: true });
    expect(repo.crew.get('g1')!.members).toHaveLength(1);
    expect(repo.crew.get('g1')!.members[0].rsvp).toBe('in');
  });

  it('DATE-03 a first answer from a page left open after an early lock shows the departure screen', async () => {
    const repo = withInvite();
    open(repo);
    fireEvent.change(await screen.findByLabelText('Give Maya your name'), { target: { value: 'Ben' } });
    lockWhileOpen(repo);
    fireEvent.click(day(/^None of these work$/));
    expect(await screen.findByText('This Venture has departed.')).toBeTruthy();
    expect(screen.getByText(/Maya has locked the date/)).toBeTruthy();
  });
});
