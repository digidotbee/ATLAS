import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('The invitation page', () => {
  it('CREW-01 shows the slide, the question, the answer form and Log in or sign up, then joins with a name and days', async () => {
    const repo = withInvite();
    open(repo);
    expect(await screen.findByText('Maya invited you.')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Cabin weekend' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Which dates work?' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Log in or sign up' }).getAttribute('href')).toContain('/login?next=%2Finvite%2Fg1');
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

  it.each([
    ['UTC', /^Pick your dates by Wed, May 19, 6:00 PM PDT\.$/],
    ['America/Los_Angeles', /^Pick your dates by Wed, May 19, 6:00 PM\.$/],
  ])('CREW-01 shows Opt in by on the Venture’s day to a visitor in %s', async (zone, text) => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...options, timeZone: zone });
    open(withInvite());
    expect(await screen.findByText(text)).toBeTruthy();
    // The calendar's months sit right under the page's h1.
    expect(screen.getByRole('heading', { level: 2, name: 'June 2027' })).toBeTruthy();
  });

  it('CREW-11 a reminder is offered before answering, under the main action, and tapping it records nothing', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    const repo = withInvite();
    open(repo);
    const row = await screen.findByRole('button', { name: /^Get a reminder before Wed,\sMay\s19$/ });
    const answer = screen.getByRole('button', { name: 'Send my answer' });
    expect(answer.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const before = [...repo.calls];
    fireEvent.click(row);
    // The same address as the group link, so it says nothing about who tapped.
    expect(screen.getByRole('link', { name: 'Subscribe' }).getAttribute('href')).toMatch(/^webcal:.*\/invite\/g1\/calendar\.ics$/);
    expect(screen.getByRole('link', { name: 'Add to calendar' }).getAttribute('href')).toBe('/invite/g1/calendar.ics?file');
    expect(repo.calls).toEqual(before);
    expect(repo.crew.get('g1')!.members).toHaveLength(1);
  });

  it('CREW-11 after picking dates, only Subscribe helps, because there’s no date yet', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    localStorage.setItem('atlas:response:g1', 't0');
    open(withInvite());
    fireEvent.click(await screen.findByRole('button', { name: 'Get the date in your calendar' }));
    expect(screen.getByRole('link', { name: 'Subscribe' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Add to calendar' })).toBeNull();
  });

  it('CREW-11 a set date can be added after an RSVP, but not by someone who can’t make it', async () => {
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    localStorage.setItem('atlas:response:g1', 't0');
    const repo = withDinner();
    repo.crew.get('g1')!.invitation.canAskBack = true;
    open(repo);
    expect(await screen.findByRole('link', { name: 'Add to calendar' })).toBeTruthy();
    cleanup();
    repo.crew.get('g1')!.members[0].rsvp = 'out';
    open(repo);
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Add to calendar' })).toBeNull();
    vi.useRealTimers();
  });

  it('CREW-11 Count me in puts Add to calendar in the box, under Saved, and Can’t make it takes it away', async () => {
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Android');
    const repo = withDinner();
    repo.crew.get('g1')!.invitation.canAskBack = true;
    open(repo);
    fireEvent.change(await screen.findByLabelText('Give Dot your name'), { target: { value: 'Ben' } });
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    const note = (await screen.findByText(/Dot can see you’re in\./)).closest('p')!;
    const add = screen.getByRole('link', { name: 'Add to calendar' });
    expect(note.nextElementSibling!.contains(add)).toBe(true);
    expect(add.getAttribute('href')).toBe('/invite/g1/calendar.ics?file');
    expect(screen.queryByRole('link', { name: /Subscribe/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Can’t make it' }));
    await screen.findByText(/Dot can see you can’t make it\./);
    expect(screen.queryByRole('link', { name: 'Add to calendar' })).toBeNull();
    vi.useRealTimers();
  });

  it('DATE-02 someone who answered before new days were added is asked about those, with their answer kept, until they save', async () => {
    const repo = withInvite();
    localStorage.setItem('atlas:response:g1', 't0');
    Object.assign(repo.crew.get('g1')!.members[0], { days: ['2027-06-05'], newRuns: [{ start: '2027-06-10', end: '2027-06-14' }, { start: '2027-06-20', end: '2027-06-20' }] });
    open(repo);
    const ask = await screen.findByText(/Do those work for you\?$/);
    expect(ask.textContent!.replace(/\s/g, ' ')).toBe('Maya added Thu, Jun 10 – Mon, Jun 14 and Sun, Jun 20. Do those work for you?');
    expect(day(/June 5, 2027/).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(day(/June 11, 2027/));
    expect(screen.getByText(/Do those work for you\?$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save my answer' }));
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(screen.queryByText(/Do those work for you/)).toBeNull();
    fireEvent.click(day(/June 11, 2027/));
    expect(screen.queryByText(/Do those work for you/)).toBeNull();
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
    expect(after(note, screen.getByRole('button', { name: /opy your private link/ }))).toBe(true);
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
    expect(await screen.findByText('Maya invited you.')).toBeTruthy();
    // The title is set in an effect, which can run just after the card is on screen.
    await waitFor(() => expect(document.title).toBe('Cabin weekend · ifcancan'));
  });

  it('CREW-01 submitting without a name asks for one; a name in use offers an initial', async () => {
    const repo = withInvite();
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'None of these work' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Add your name/);
    const field = screen.getByLabelText('Give Maya your name');
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(field, { target: { value: 'linda' } });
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
    expect(screen.getByRole('button', { name: /opy your private link/ })).toBeTruthy();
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

  it('CREW-04 a full Venture that no longer takes people says it is full, with nothing to ask for', async () => {
    open(withInvite('full', 6));
    expect(await screen.findByRole('heading', { name: 'This Venture is full.' })).toBeTruthy();
    expect(screen.getByText('All 6 spots are filled. Ask Maya if there’s still room.')).toBeTruthy();
    expect(screen.queryByLabelText('Give Maya your name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ask for a spot' })).toBeNull();
  });

  /** Full, with joining otherwise open. */
  function withFull(limit = 6): FakeRepo {
    const repo = withInvite('full', limit);
    repo.crew.get('g1')!.invitation.canAsk = true;
    return repo;
  }

  const signIn = async (repo: FakeRepo, name = 'Ben') => {
    repo.profiles.set('u1', { displayName: name, photoUrl: null });
    await repo.verifyCode('ben@example.test', '123456');
  };
  function signedInRepo(repo: FakeRepo) {
    repo.nextUser = { id: 'u1' };
    return repo;
  }

  it('CREW-04 asking for a spot takes an account, and logging in from the full screen asks by itself', async () => {
    const repo = signedInRepo(withFull(1));
    open(repo);
    expect(await screen.findByText('Want in? Log in or sign up, and we’ll ask Maya for a spot.')).toBeTruthy();
    expect(screen.getByText('The only spot is filled.')).toBeTruthy();
    expect(screen.queryByLabelText('Give Maya your name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ask for a spot' })).toBeNull();
    const login = screen.getByRole('link', { name: 'Log in or sign up with email' });
    expect(login.getAttribute('href')).toContain('/login?next=%2Finvite%2Fg1');
    login.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(login);
    expect(repo.calls).not.toContain('askForSpot');
    // Back from the log in screen, signed in.
    cleanup();
    await signIn(repo);
    open(repo);
    expect((await screen.findByText('Maya has been notified.')).closest('p')!.textContent).toBe('Maya has been notified. Check back here or on your ifcancan home page for the answer.');
    expect(screen.getByRole('heading', { name: 'You asked to join.' })).toBeTruthy();
    expect(repo.spots.get('g1')!.requests.map((r) => r.name)).toEqual(['Ben']);
    // Coming back before the Planner answers says the same thing and sends nothing more.
    cleanup();
    open(repo);
    expect(await screen.findByText('Maya has been notified.')).toBeTruthy();
    expect(repo.calls.filter((c) => c === 'askForSpot')).toHaveLength(1);
  });

  it('CREW-04 someone already signed in, or who left the log in screen, asks only with a tap', async () => {
    const repo = signedInRepo(withFull());
    open(repo);
    const login = await screen.findByRole('link', { name: 'Log in or sign up with email' });
    login.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(login);
    cleanup();
    open(repo); // Back, still signed out.
    await screen.findByRole('link', { name: 'Log in or sign up with email' });
    cleanup();
    await signIn(repo);
    open(repo);
    const ask = await screen.findByRole('button', { name: 'Ask for a spot' });
    expect(repo.calls).not.toContain('askForSpot');
    fireEvent.click(ask);
    expect(await screen.findByText('Maya has been notified.')).toBeTruthy();
  });

  it('CREW-04 after asking, the person can choose to be emailed if there’s room, and take it back', async () => {
    const repo = signedInRepo(withFull());
    await signIn(repo);
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Ask for a spot' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Email me if there’s room' }));
    expect(await screen.findByText('We’ll email ben@example.test if Maya makes room.')).toBeTruthy();
    expect(repo.spots.get('g1')!.requests[0].emailMe).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Don’t email me' }));
    expect(await screen.findByRole('button', { name: 'Email me if there’s room' })).toBeTruthy();
    expect(repo.spots.get('g1')!.requests[0].emailMe).toBe(false);
  });

  it('CREW-04 when no email could be sent, the page doesn’t say the Planner was notified or offer an email', async () => {
    const repo = signedInRepo(withFull());
    repo.emailOff = true;
    await signIn(repo);
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Ask for a spot' }));
    expect((await screen.findByText('Maya can see your request.')).closest('p')!.textContent)
      .toBe('Maya can see your request. Check back here or on your ifcancan home page for the answer.');
    expect(screen.queryByText(/has been notified/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Email me if there’s room' })).toBeNull();
  });

  it('CREW-04 once the Planner makes room, the same page opens the invitation to that person', async () => {
    const repo = signedInRepo(withFull());
    await signIn(repo);
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Ask for a spot' }));
    await screen.findByText('Maya has been notified.');
    repo.spots.get('g1')!.requests[0].made = true;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(await screen.findByText('There’s room for you.')).toBeTruthy();
    expect((screen.getByLabelText('Give Maya your name') as HTMLInputElement).value).toBe('Ben');
    // The database lets this account into the spot held for it, though the Venture is full to others.
    repo.joinVenture = async () => ({ outcome: 'joined', membershipId: 'm9', token: 't9' });
    fireEvent.click(day(/June 5, 2027/));
    fireEvent.click(day(/June 5, 2027/));
    fireEvent.click(screen.getByRole('button', { name: 'Send my answer' }));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(screen.queryByText('There’s room for you.')).toBeNull();
  });

  it('CREW-04 asking when a spot has just opened shows the invitation instead', async () => {
    const repo = signedInRepo(withFull());
    await signIn(repo);
    open(repo);
    const ask = await screen.findByRole('button', { name: 'Ask for a spot' });
    repo.crew.get('g1')!.invitation.state = 'open';
    fireEvent.click(ask);
    expect(await screen.findByRole('button', { name: 'Send my answer' })).toBeTruthy();
  });

  it('CREW-02 a full Venture past asking still offers Log in to someone who already answered with an account', async () => {
    open(withInvite('full'));
    expect((await screen.findByRole('link', { name: 'Log in' })).getAttribute('href')).toContain('/login?next=%2Finvite%2Fg1');
    expect(screen.getByText('Already answered?')).toBeTruthy();
    expect(screen.getByText(/use your private link/)).toBeTruthy();
  });

  it.each(['full', 'open'] as const)('CREW-04 the Planner opening their own %s link gets Open Plan Board', async (state) => {
    const repo = withInvite(state);
    Object.assign(repo.crew.get('g1')!.invitation, { canAsk: state === 'full', ventureId: 'v1' });
    open(repo);
    expect((await screen.findByRole('link', { name: 'Open Plan Board' })).getAttribute('href')).toBe('/ventures/v1/plan');
    expect(screen.queryByRole('button', { name: 'Ask for a spot' })).toBeNull();
    expect(screen.queryByText('Already answered?')).toBeNull();
  });

  it('DATE-04 a fixed date shows its date and RSVP by on the card, and Count me in joins with a name', async () => {
    const repo = withDinner();
    open(repo);
    expect(await screen.findByText('Dot invited you.')).toBeTruthy();
    expect(screen.getByText('Mon, Dec 21')).toBeTruthy();
    expect(screen.getByText('RSVP by Sat, Dec 19.')).toBeTruthy();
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
    // Once it has started, there is no way back in.
    expect(await screen.findByRole('heading', { name: 'This Venture has departed.' })).toBeTruthy();
    expect(screen.getByText('RSVPs closed before you answered.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Count me in' })).toBeNull();
    expect(screen.queryByText(/Count you in|Already answered/)).toBeNull();
  });

  it('CREW-08 a signed-in member who missed RSVP by sees the same screen from the group link', async () => {
    const repo = withDinner('open');
    Object.assign(repo.crew.get('g1')!.invitation, { lapsed: true, canAskBack: true });
    open(repo);
    expect(await screen.findByRole('heading', { name: 'You missed the RSVP.' })).toBeTruthy();
    expect(screen.getByText(/^RSVPs closed Sat, Dec 19\.$/)).toBeTruthy();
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

  it('CREW-08 a guest who missed RSVP by logs in, which asks to come back, and can choose to be emailed', async () => {
    const repo = withDinner('closed', false);
    Object.assign(repo.crew.get('g1')!.members[0], { rsvp: null, lapsed: true });
    repo.crew.get('g1')!.invitation.canAskBack = true;
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Want back in? Log in or sign up, and we’ll ask Dot to let you back in.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'You missed the RSVP.' })).toBeTruthy();
    expect(screen.getByText(/^RSVPs closed Sat, Dec 19\.$/)).toBeTruthy();
    const login = screen.getByRole('link', { name: 'Log in or sign up with email' });
    login.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(login);
    cleanup();
    repo.nextUser = { id: 'u1' };
    repo.profiles.set('u1', { displayName: 'Linda', photoUrl: null });
    await repo.verifyCode('linda@example.test', '123456');
    open(repo);
    expect((await screen.findByText('Dot has been notified.')).closest('p')!.textContent).toBe('Dot has been notified. Check back here or on your ifcancan home page for the answer.');
    expect(screen.getByRole('heading', { name: 'You asked to come back.' })).toBeTruthy();
    // Their earlier entry goes with the request.
    expect(repo.calls.filter((c) => c.startsWith('askForSpot'))).toEqual(['askForSpot t0']);
    fireEvent.click(screen.getByRole('button', { name: 'Email me if I’m back in' }));
    expect(await screen.findByText('We’ll email linda@example.test if Dot lets you back in.')).toBeTruthy();
    // The Planner lets them back in while the page waits.
    Object.assign(repo.crew.get('g1')!.members[0], { lapsed: false, letBackIn: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(await screen.findByText('Dot let you back in. You can answer until it starts.')).toBeTruthy();
  });

  it('CREW-04 a log in tap made before the sign-in check finishes still asks once they are back', async () => {
    const repo = withDinner('full', false);
    repo.crew.get('g1')!.invitation.canAsk = true;
    const settled = repo.currentUser;
    let finishCheck = () => {};
    repo.currentUser = () => new Promise((resolve) => { finishCheck = () => resolve(null); });
    open(repo);
    const login = await screen.findByRole('link', { name: 'Log in or sign up with email' });
    login.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(login);
    await act(async () => finishCheck());
    cleanup();
    repo.currentUser = settled;
    repo.nextUser = { id: 'u1' };
    repo.profiles.set('u1', { displayName: 'Linda', photoUrl: null });
    await repo.verifyCode('linda@example.test', '123456');
    open(repo);
    expect(await screen.findByText('Dot has been notified.')).toBeTruthy();
  });

  it('CREW-08 a signed-in member who missed RSVP by asks to come back with one tap', async () => {
    const repo = withDinner('closed', false);
    Object.assign(repo.crew.get('g1')!.invitation, { lapsed: true, canAskBack: true });
    repo.nextUser = { id: 'u1' };
    repo.profiles.set('u1', { displayName: 'Cora', photoUrl: null });
    await repo.verifyCode('cora@example.test', '123456');
    open(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Ask to come back' }));
    expect(await screen.findByText('Dot has been notified.')).toBeTruthy();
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

  const lockedJune = { runs: [], dated: { start: '2027-06-11', end: '2027-06-13' }, rsvpBy: '2027-05-28T06:59:00Z' };

  it('DATE-03 / DATE-04 someone new opens a locked date: it says the dates are locked in, and they RSVP without asking', async () => {
    const repo = withInvite();
    Object.assign(repo.crew.get('g1')!.invitation, { ...lockedJune, rsvpOpen: true, canAskBack: true });
    open(repo);
    expect(await screen.findByRole('heading', { name: 'Can you make it?' })).toBeTruthy();
    expect(screen.getByLabelText('Invitation').querySelector('p')!.textContent!.replace(/\u00a0/g, ' '))
      .toBe('Maya invited you. The dates are already locked in for Fri, Jun 11 – Sun, Jun 13. RSVP by Thu, May 27.');
    fireEvent.change(screen.getByLabelText('Give Maya your name'), { target: { value: 'Ben' } });
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(repo.calls).toContain('rsvpVenture Ben in');
  });

  it.each([
    ['too late for the RSVP', { ...lockedJune, closedReason: 'rsvp', canAsk: true, canAskBack: true }, 'You missed the RSVP.', /^RSVPs closed Thu, May 27\.$/, 'to let you in'],
    ['no spots left', { ...lockedJune, state: 'full', rsvpOpen: true, limit: 4, canAsk: true, canAskBack: true }, 'This Venture is full.', /^All 4 spots are filled\.$/, 'for a spot'],
    ['voting over with no date yet', { closedReason: 'cutoff' }, 'The date isn’t set yet.', /^The time to pick dates has passed\. Once Maya sets the date, you can RSVP from this link\.$/, null],
    ['already started', { ...lockedJune, closedReason: 'rsvp' }, 'This Venture has departed.', /^Joining closed when it started\.$/, null],
  ] as const)('DATE-03 / CREW-04 closed because of %s: says so, and offers to ask only while someone could be let in', async (_, patch, heading, line, ask) => {
    const repo = withInvite('closed');
    Object.assign(repo.crew.get('g1')!.invitation, patch);
    open(repo);
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
    expect(screen.getByText(line)).toBeTruthy();
    expect(screen.getByText(/^Already answered\?/)).toBeTruthy();
    expect(screen.queryByText(/^Want in\?/)?.textContent ?? null).toBe(ask && `Want in? Log in or sign up, and we’ll ask Maya ${ask}.`);
    expect(screen.queryByLabelText('Give Maya your name')).toBeNull();
    // Nobody who can't answer is told to RSVP by a date.
    expect(screen.queryByText(/^RSVP by/)).toBeNull();
  });

  it('CREW-04 / DATE-04 someone new asks after RSVP by, and once let in can answer until it starts', async () => {
    const repo = signedInRepo(withInvite('closed'));
    Object.assign(repo.crew.get('g1')!.invitation, { ...lockedJune, closedReason: 'rsvp', canAsk: true, canAskBack: true, rsvpOpen: false });
    await signIn(repo);
    open(repo);
    const ask = await screen.findByRole('button', { name: 'Ask to join' });
    // They leave the tab and come back the moment the page says so.
    const back = new MutationObserver(() => {
      if (!screen.queryByRole('heading', { name: 'You asked to join.' })) return;
      back.disconnect();
      repo.spots.get('g1')!.requests[0].made = true;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    back.observe(document.body, { childList: true, subtree: true, characterData: true });
    fireEvent.click(ask);
    expect((await screen.findByText('Maya let you in.')).closest('p')!.textContent).toBe('Maya let you in. You can answer until it starts.');
    // That deadline has passed for everyone else, so it isn't shown to them.
    expect(screen.queryByText(/RSVP by/)).toBeNull();
    repo.rsvpVenture = async () => ({ outcome: 'joined', membershipId: 'm9', token: 't9' });
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    expect(await screen.findByRole('button', { name: 'Count me in', pressed: true })).toBeTruthy();
    // They can change it straight away, though RSVP by has passed.
    expect((screen.getByRole('button', { name: 'Can’t make it' }) as HTMLButtonElement).disabled).toBe(false);
  });

  /** The Planner locks June 11–13 while a page is open. */
  function lockWhileOpen(repo: FakeRepo) {
    const v = repo.crew.get('g1')!;
    v.invitation = { ...v.invitation, state: 'open', closedReason: null, canAskBack: true, ...lockedJune, rsvpOpen: true };
    repo.submitAvailability = async () => ({ outcome: 'closed' });
    repo.joinVenture = async () => ({ outcome: 'closed' });
  }

  it('CREW-04 a first answer from a page left open meets a date locked meanwhile, and can RSVP to it', async () => {
    const repo = withInvite();
    open(repo);
    fireEvent.change(await screen.findByLabelText('Give Maya your name'), { target: { value: 'Noor' } });
    lockWhileOpen(repo);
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
    expect(screen.getByText('Fri, Jun 11 – Sun, Jun 13')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Cabin weekend' }).innerHTML).toContain('M7 11V7a5 5 0 0 1 10 0v4'); // the lock
    expect(screen.getByText(/The dates are locked in for/)).toBeTruthy();
    expect(screen.getByText('RSVP by Thu, May 27.')).toBeTruthy();
    fireEvent.click(day(/^Count me in$/));
    await screen.findByRole('button', { name: 'Count me in', pressed: true });
    expect(repo.crew.get('g1')!.members).toHaveLength(1);
    expect(repo.crew.get('g1')!.members[0].rsvp).toBe('in');
  });

  it('CREW-13 a cancelled Venture says what it was, when and who cancelled it, and takes no answer, on the group link and a private one', async () => {
    const repo = withDinner();
    repo.crew.get('g1')!.invitation = { ...repo.crew.get('g1')!.invitation, state: 'closed', cancelled: true, rsvpOpen: false };
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Holiday dinner was cancelled.');
    expect(document.querySelector('.invite-asked p')!.textContent!.trim().replace(/\u00a0/g, ' ')).toBe('Dot cancelled it. It was set for Mon, Dec 21.');
    expect(screen.getByRole('img', { name: 'Holiday dinner, cancelled' }).innerHTML).toContain('>CANCELLED<');
    // All that's left is a guest's own answer to delete (CREW-15).
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Delete my answer']);
    expect(screen.queryByText(/Already answered|The plan|Responding as/)).toBeNull();
  });

  it('CREW-13 cancelled while the page was open, answering shows that instead of an error', async () => {
    for (const refuse of [
      async () => { throw new Error('Couldn’t send your answer: This Venture was cancelled.'); },
      async () => ({ outcome: 'closed' as const }),
    ]) {
      const repo = withDinner();
      open(repo);
      fireEvent.change(await screen.findByLabelText('Give Dot your name'), { target: { value: 'Kai' } });
      repo.crew.get('g1')!.invitation = { ...repo.crew.get('g1')!.invitation, state: 'closed', cancelled: true };
      repo.rsvpVenture = refuse;
      fireEvent.click(day(/^Count me in$/));
      expect(await screen.findByRole('heading', { name: 'Holiday dinner was cancelled.' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
      cleanup();
    }
  });

  const guest = (repo: FakeRepo) => { localStorage.setItem('atlas:response:g1', 't0'); open(repo); };
  const del = (name = 'Delete my answer') => screen.getByRole('button', { name });

  it('CREW-15 a guest deletes their answer after being asked once, and can answer again as someone new', async () => {
    const repo = withDinner();
    guest(repo);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my answer' }));
    const heading = await screen.findByRole('heading', { name: 'Delete your answer?' });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    fireEvent.click(del('Keep it'));
    expect(repo.crew.get('g1')!.members).toHaveLength(1);
    fireEvent.click(del());
    // A failed delete changes nothing.
    repo.failNext = true;
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my answer' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Your answer is still here. Check your connection and try again.');
    expect(repo.crew.get('g1')!.members).toHaveLength(1);
    expect(localStorage.getItem('atlas:response:g1')).toBe('t0');
    fireEvent.click(del());
    expect(await screen.findByRole('heading', { name: 'Your answer is deleted.' })).toBeTruthy();
    expect(repo.crew.get('g1')!.members).toHaveLength(0);
    expect(localStorage.getItem('atlas:response:g1')).toBeNull();
    fireEvent.click(del('Answer again'));
    const name = await screen.findByLabelText('Give Dot your name') as HTMLInputElement;
    expect(name.value).toBe('');
    fireEvent.change(name, { target: { value: 'Kai' } });
    fireEvent.click(day(/^Count me in$/));
    expect(await screen.findByText('Responding as')).toBeTruthy();
    expect(repo.crew.get('g1')!.members.map((m) => m.name)).toEqual(['Kai']);
  });

  it('CREW-15 works after RSVPs close, after a cancel and for someone who missed RSVP by, with nothing to answer again', async () => {
    for (const change of [{ state: 'closed' as const, rsvpOpen: false }, { state: 'closed' as const, cancelled: true, rsvpOpen: false }, 'lapsed' as const]) {
      const repo = withDinner('closed', false);
      const v = repo.crew.get('g1')!;
      if (change === 'lapsed') v.members[0].lapsed = true;
      else v.invitation = { ...v.invitation, ...change };
      guest(repo);
      fireEvent.click(await screen.findByRole('button', { name: 'Delete my answer' }));
      await screen.findByRole('heading', { name: 'Delete your answer?' });
      fireEvent.click(del());
      expect(await screen.findByRole('heading', { name: 'Your answer is deleted.' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Answer again' })).toBeNull();
      expect(v.members).toHaveLength(0);
      cleanup();
    }
  });

  it('CREW-15 without a private link that works, the page says who to write to and deletes nothing', async () => {
    for (const token of [null, 'removed-by-the-planner']) {
      const repo = withDinner();
      if (token) localStorage.setItem('atlas:response:g1', token);
      open(repo);
      fireEvent.click(await screen.findByRole('button', { name: 'Delete an earlier answer' }));
      expect(screen.getByRole('link', { name: 'privacy@orivoir.com' }).getAttribute('href')).toBe('mailto:privacy@orivoir.com');
      expect(screen.queryByRole('button', { name: 'Delete my answer' })).toBeNull();
      expect(repo.calls.filter((c) => c.startsWith('deleteAnswer'))).toHaveLength(0);
      cleanup();
    }
  });

  it('CREW-14 a link to a deleted account’s cancelled Venture says only that', async () => {
    const repo = withDinner('closed', false);
    repo.crew.get('g1')!.invitation = { ...repo.crew.get('g1')!.invitation, cancelled: true, title: '', planner: '', dated: null };
    open(repo);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('This Venture was cancelled.');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/Dot|dinner|Dec/);
  });
});
