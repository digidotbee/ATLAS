import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FAKE_CODE, fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import type { CrewPlan as Plan } from '../cloud/crew';
import { StoreProvider } from '../state/store';
import { CrewPlan } from './CrewPlan';
import { InvitePage } from './InvitePage';

const plan: Plan = {
  items: [
    { day: null, name: 'Beach house', home: true },
    { day: 0, name: 'Fish tacos', time: '18:00' },
    { day: 1, name: 'Shave ice', time: '13:00', place: 'Haleiwa' },
    { day: 1, name: 'Naps' },
  ],
  bring: [{ name: 'Cooler', quantity: 2 }, { name: 'Towel', quantity: 1 }], feel: 'Slow mornings', avoid: 'Shellfish', notes: '',
};
const nothing: Plan = { items: [], bring: [], feel: '', avoid: '', notes: '' };

/** A fixed-date Venture where Linda, a guest, is in and Omar can't make it. */
function venture(shown: Plan = plan): FakeRepo {
  const repo = fakeRepo();
  repo.crew.set('g1', {
    invitation: {
      title: 'Dawn Patrol', planner: 'Maya', timeZone: 'America/Los_Angeles', lengthNights: null, optInBy: null, state: 'open', limit: 8,
      mine: null, runs: [], dated: { start: '2027-03-12', end: '2027-03-14' }, rsvpBy: '2027-03-06T07:59:00Z', rsvpOpen: true,
    },
    members: [
      { id: 'm0', token: 't0', name: 'Linda', days: [], requestKey: 'k0', rsvp: 'in' },
      { id: 'm1', token: 't1', name: 'Omar', days: [], requestKey: 'k1', rsvp: 'out' },
    ],
    plan: shown,
  });
  return repo;
}
const open = (repo: FakeRepo, token?: string) => {
  if (token) localStorage.setItem('atlas:response:g1', token);
  return render(<StoreProvider repo={repo}><InvitePage token="g1" /></StoreProvider>);
};
const title = () => screen.queryByRole('heading', { name: 'The plan' });

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

describe('The Crew’s plan', () => {
  it('D6 shows Whole Venture first, then the days, with the first open and the rest a tap away', () => {
    render(<CrewPlan plan={plan} dated={{ start: '2027-03-12' }} planner="Maya" />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Whole Venture', 'Friday, Mar 121 plan', 'Saturday, Mar 132 plans', 'What to bring']);
    const saturday = screen.getByRole('button', { name: /Saturday/ });
    expect(screen.getByRole('button', { name: /Friday/ }).getAttribute('aria-expanded')).toBe('true');
    expect(saturday.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: /Haleiwa/ })).toBeNull();
    fireEvent.click(saturday);
    expect(screen.getByRole('link', { name: 'Haleiwa, open in Maps' }).getAttribute('href')).toBe('https://www.google.com/maps/search/?api=1&query=Haleiwa');
    expect(screen.getByText('Cooler × 2 · Towel')).toBeTruthy();
  });

  it('D6 says a place is someone’s home without a link, and numbers the days while dates are open', () => {
    render(<CrewPlan plan={plan} dated={null} planner="Maya" />);
    expect(screen.getByText('At someone’s home')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Day 2/ })).toBeTruthy();
  });

  it('D6 a plan with nothing in it says whose plan is coming', () => {
    render(<CrewPlan plan={nothing} dated={null} planner="Maya" />);
    expect(screen.getByText('Nothing decided yet. It shows up here as Maya plans.')).toBeTruthy();
  });

  it('D6 appears once someone is in, and goes when they can’t make it', async () => {
    open(venture());
    fireEvent.change(await screen.findByLabelText('Give Maya your name'), { target: { value: 'Ben' } });
    expect(title()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Count me in' }));
    await waitFor(() => expect(title()).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Can’t make it' }));
    await waitFor(() => expect(title()).toBeNull());
    expect(screen.getByRole('button', { name: /opy your private link/ })).toBeTruthy();
  });

  it('D6 the answer still shows when the plan can’t load', async () => {
    const repo = venture();
    repo.crewPlan = async () => { throw new Error('down'); };
    open(repo, 't0');
    expect(await screen.findByRole('button', { name: 'Count me in' })).toBeTruthy();
    expect(title()).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CREW-01 logging in to keep the plan links the guest’s answer to the account', async () => {
    const repo = venture();
    const page = open(repo, 't0');
    const link = await screen.findByRole('link', { name: 'Log in or sign up' });
    expect(link.getAttribute('href')).toContain('/login?next=%2Finvite%2Fg1');
    expect(screen.getByRole('button', { name: 'Or copy your private link' })).toBeTruthy();
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    page.unmount();
    await repo.verifyCode('linda@example.test', FAKE_CODE);
    open(repo);
    await waitFor(() => expect(title()).toBeTruthy());
    expect(repo.calls).toContain('keepResponse t0');
    expect(within(document.body).queryByText(/private link/)).toBeNull();
  });

  it('CREW-01 someone already logged in keeps a guest’s answer only with a tap', async () => {
    const repo = venture();
    await repo.verifyCode('linda@example.test', FAKE_CODE);
    open(repo, 't0');
    const keep = await screen.findByRole('button', { name: 'Keep this plan in my account' });
    expect(repo.calls).not.toContain('keepResponse t0');
    fireEvent.click(keep);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Keep this plan in my account' })).toBeNull());
    expect(repo.calls).toContain('keepResponse t0');
  });
});
