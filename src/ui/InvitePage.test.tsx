import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
      optInBy: '2027-05-20T01:00:00Z', state, limit, mine: null,
      runs: [{ start: '2027-06-04', end: '2027-06-08' }, { start: '2027-06-10', end: '2027-06-14' }],
    },
    members: [{ id: 'm0', token: 't0', name: 'Linda', days: [], requestKey: 'k0' }],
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

  it('CREW-04 a full Venture shows the departure screen', async () => {
    open(withInvite('full', 6));
    expect(await screen.findByText('This Venture has departed.')).toBeTruthy();
    expect(screen.getByText(/All 6 spots are filled/)).toBeTruthy();
    expect(screen.queryByLabelText('Give Maya your name')).toBeNull();
  });
});
