import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { InvitePage } from './InvitePage';

/** Linda has answered. A dinner takes RSVPs; a weekend takes days. */
function withCrew(kind: 'dinner' | 'weekend', limit = 6): FakeRepo {
  const repo = fakeRepo();
  repo.crew.set('g1', {
    invitation: {
      title: 'Cabin', planner: 'Maya', timeZone: 'America/Los_Angeles', lengthNights: null, optInBy: null, state: 'open', limit, mine: null,
      ...(kind === 'dinner'
        ? { runs: [], dated: { start: '2027-06-05', end: '2027-06-05' }, rsvpBy: '2027-06-01T07:00:00Z', rsvpOpen: true }
        : { runs: [{ start: '2027-06-04', end: '2027-06-08' }], dated: null, rsvpBy: null, rsvpOpen: false }),
    },
    members: [{ id: 'm0', token: 't0', name: 'Linda', days: ['2027-06-05'], requestKey: 'k0', rsvp: kind === 'dinner' ? 'in' : null }],
  });
  return repo;
}
const open = (repo: FakeRepo) => render(<StoreProvider repo={repo}><InvitePage token="g1" /></StoreProvider>);
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const hint = () => document.getElementById('party-hint')!.textContent;
const name = async (value = 'Ben') => fireEvent.change(await screen.findByLabelText('Give Maya your name'), { target: { value } });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('Bringing anyone?', () => {
  it('CREW-06 stays closed until it’s tapped, and an answer without it counts one person', async () => {
    const repo = withCrew('dinner');
    open(repo);
    await name();
    const link = screen.getByRole('button', { name: 'Bringing anyone?' });
    expect(link.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'One more' })).toBeNull();
    tap('Count me in');
    expect(await screen.findByText(/Maya can see you’re in\./)).toBeTruthy();
    expect(repo.calls).toContain('rsvpVenture Ben in');
  });

  it('DATE-04 one RSVP covers three, and says so', async () => {
    const repo = withCrew('dinner');
    open(repo);
    await name();
    tap('Bringing anyone?');
    expect(hint()).toBe('Count kids too.');
    tap('One more');
    tap('One more');
    expect(screen.getByRole('button', { name: '3 of you' })).toBeTruthy();
    tap('Count us in');
    expect(await screen.findByText(/Maya can see all 3 are in\./)).toBeTruthy();
    expect(repo.calls).toContain('rsvpVenture Ben in for 3');
    expect(screen.getByText('Ben + 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change how many' })).toBeTruthy();
  });

  it('CREW-06 days are for everyone the answer covers', async () => {
    const repo = withCrew('weekend');
    open(repo);
    await name();
    tap('Bringing anyone?');
    tap('One more');
    expect(hint()).toBe('Pick days all 2 can make.');
    tap('Available every day');
    tap('Send my answer');
    expect(await screen.findByText('Ben + 1')).toBeTruthy();
    expect(repo.calls.at(-1)).toMatch(/^joinVenture Ben 2027-06-04,.* for 2$/);
  });

  it('CREW-04 the plus stops at the spots left', async () => {
    open(withCrew('dinner', 3));
    await name();
    tap('Bringing anyone?');
    tap('One more');
    expect(hint()).toBe('That’s every spot left. Maya can add more.');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'One more' }).disabled).toBe(true);
  });

  it('CREW-06 coming back restores the number, and a new one waits for the answer', async () => {
    const repo = withCrew('dinner');
    repo.crew.get('g1')!.members[0].party = 3;
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Linda + 2')).toBeTruthy();
    tap('Change how many');
    tap('One fewer');
    expect(hint()).toBe('Answer again to save it.');
    // Nothing is chosen until it's sent again.
    expect(screen.getByRole('button', { name: 'Count us in' }).getAttribute('aria-pressed')).toBeNull();
    tap('Count us in');
    expect(await screen.findByText('Linda + 1')).toBeTruthy();
    expect(repo.calls).toContain('submitRsvp in for 2');
  });

  it('DATE-04 Can’t make it counts one person, whatever the number was', async () => {
    const repo = withCrew('dinner');
    repo.crew.get('g1')!.members[0].party = 3;
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    await screen.findByText('Linda + 2');
    tap('Can’t make it');
    expect(await screen.findByText(/Maya can see you can’t make it\./)).toBeTruthy();
    expect(repo.calls).toContain('submitRsvp out');
    expect(screen.getByText('Linda')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bringing anyone?' })).toBeTruthy();
  });

  it('CREW-06 None of these work counts one person too', async () => {
    const repo = withCrew('weekend');
    repo.crew.get('g1')!.members[0].party = 3;
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    await screen.findByText('Linda + 2');
    tap('None of these work');
    await waitFor(() => expect(repo.calls).toContain('submitAvailability '));
    expect(await screen.findByText('Linda')).toBeTruthy();
  });

  it('CREW-04 when others took the spots meanwhile, nothing is saved and it says how many are left', async () => {
    const repo = withCrew('dinner');
    open(repo);
    await name();
    tap('Bringing anyone?');
    tap('One more');
    tap('One more');
    repo.crew.get('g1')!.members[0].party = 4;
    tap('Count us in');
    expect((await screen.findByRole('alert')).textContent).toBe('Your answer wasn’t saved. There are only 2 spots for you now.');
    expect(hint()).toBe('Only 2 spots are left. Maya can add more.');
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Ben');
    tap('One fewer');
    tap('Count us in');
    expect(await screen.findByText('Ben + 1')).toBeTruthy();
  });

  it('CREW-05 on their own full invitation, the Planner gets a way to add spots, and coming back from it counts them', async () => {
    const repo = withCrew('dinner', 1);
    Object.assign(repo.crew.get('g1')!.invitation, { ventureId: 'v1', state: 'full' });
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    await screen.findByText('Linda');
    tap('Bringing anyone?');
    expect(hint()).toBe('Every spot is filled. Add spots');
    expect(screen.getByRole('link', { name: 'Add spots' }).getAttribute('href')).toBe('/ventures/v1/who');
    repo.crew.get('g1')!.invitation.limit = 3;
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => expect(hint()).toBe('Count kids too.'));
    tap('One more');
    tap('Count us in');
    expect(await screen.findByText('Linda + 1')).toBeTruthy();
  });

  it('CREW-06 anyone else on a full Venture is told who can add spots', async () => {
    const repo = withCrew('dinner', 1);
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    await screen.findByText('Linda');
    tap('Bringing anyone?');
    expect(hint()).toBe('Every spot is filled. Maya can add more.');
  });

  it('DATE-04 once RSVPs have closed the number shows but can’t change', async () => {
    const repo = withCrew('dinner');
    Object.assign(repo.crew.get('g1')!.invitation, { rsvpOpen: false, state: 'closed' });
    repo.crew.get('g1')!.members[0].party = 3;
    localStorage.setItem('atlas:response:g1', 't0');
    open(repo);
    expect(await screen.findByText('Linda + 2')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change how many' })).toBeNull();
  });
});
