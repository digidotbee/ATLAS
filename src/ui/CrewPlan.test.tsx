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
    expect(screen.getByRole('button', { name: 'Copy your private link' })).toBeTruthy();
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
    const keep = await screen.findByRole('button', { name: 'Add this plan to my account' });
    expect(repo.calls).not.toContain('keepResponse t0');
    fireEvent.click(keep);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Add this plan to my account' })).toBeNull());
    expect(repo.calls).toContain('keepResponse t0');
  });

  it('BOARD-06 a day divides once the Planner puts something in a part of it, exact times first', () => {
    const items = [{ day: 0, name: 'Anytime nap' }, { day: 0, name: 'Bonfire', part: 'evening' }, { day: 0, name: 'Tacos', time: '18:00' }, { day: 0, name: 'Surf', time: '06:30' }];
    render(<CrewPlan plan={{ ...nothing, items }} dated={null} planner="Maya" />);
    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.parentElement!.textContent)).toEqual([
      'Morning6:30 AMSurf', 'Evening6:00 PMTacosBonfire', 'Any timeAnytime nap']);
  });

  it('BOARD-06 a day stays one list, in order, until the Planner chooses a part of it', () => {
    const items = [{ day: 0, name: 'Tacos', time: '18:00' }, { day: 0, name: 'Setup', time: '16:00' }];
    const ideas = [{ id: 'i1', day: 0, when: 'evening', name: 'Karaoke', url: null, by: 'Kai' }];
    const show = (list: Plan['items']) => <CrewPlan plan={{ ...nothing, items: list }} ideas={ideas} dated={{ start: '2027-03-12', end: '2027-03-12' }} planner="Maya" />;
    const page = render(show(items));
    expect(screen.queryByRole('heading', { level: 4 })).toBeNull();
    expect(screen.getAllByRole('listitem').map((i) => i.textContent)).toEqual(['4:00 PMSetup', '6:00 PMTacos', 'KaraokeEvening · Kai’s idea']);
    page.rerender(show([...items, { day: 0, name: 'Naps', part: 'afternoon' }]));
    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['Afternoon', 'Evening']);
  });

  /** Linda answered with an account, and `help` is where she stands. */
  async function linda(help?: 'asked' | 'yes'): Promise<FakeRepo> {
    const repo = venture();
    await repo.verifyCode('linda@example.test', FAKE_CODE);
    await repo.keepResponse('g1', 't0');
    repo.helping.set('g1', { help: help ? { 'user-linda@example.test': help } : {}, ideas: [
      { id: 'i1', day: 0, when: '09:30', name: 'Kayak', url: 'https://example.test/kayak', by: 'Kai' }] });
    return repo;
  }

  it('CREW-03 someone in with an account asks to help plan once, and sees everyone’s ideas meanwhile', async () => {
    const repo = await linda();
    open(repo);
    expect(await screen.findByText(/Kai’s idea/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Link for Kayak' }).getAttribute('href')).toBe('https://example.test/kayak');
    expect(screen.queryByRole('button', { name: /Add an idea/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ask to help plan' }));
    expect(await screen.findByText('You asked to help plan.')).toBeTruthy();
    expect(repo.calls).toContain('askToHelp');
  });

  it('BOARD-02 someone who helps plan adds an idea to any day with a time and a link, and removes it', async () => {
    const repo = await linda('yes');
    open(repo);
    expect(await screen.findByRole('button', { name: /Sunday, Mar 14Nothing yet/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add an idea, Friday, Mar 12' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add idea' }));
    expect(screen.getByRole('alert').textContent).toBe('Give your idea a name.');
    fireEvent.change(screen.getByLabelText('Your idea'), { target: { value: ' Bonfire ' } });
    fireEvent.change(screen.getByLabelText('Link (optional)'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add idea' }));
    expect(screen.getByRole('alert').textContent).toContain('web address');
    fireEvent.change(screen.getByLabelText('Link (optional)'), { target: { value: 'example.test/fire' } });
    fireEvent.click(screen.getByRole('button', { name: 'Evening' }));
    fireEvent.click(screen.getByRole('button', { name: 'Set a time' }));
    expect((screen.getByLabelText('Time') as HTMLSelectElement).value).toBe('18:00');
    repo.failNext = true;
    fireEvent.click(screen.getByRole('button', { name: 'Add idea' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Couldn\'t add your idea'));
    fireEvent.click(screen.getByRole('button', { name: 'Add idea' }));
    expect(await screen.findByText(/6:00 PM · Your idea/)).toBeTruthy();
    expect(repo.calls).toContain('addIdea 0 18:00 Bonfire https://example.test/fire');
    fireEvent.click(screen.getByRole('button', { name: 'Remove Bonfire' }));
    await waitFor(() => expect(screen.queryByText('Bonfire')).toBeNull());
  });

  it('CREW-03 the Planner who answers their own Venture isn’t asked to help plan it', async () => {
    const repo = await linda();
    repo.crew.get('g1')!.invitation.ventureId = 'v1';
    open(repo);
    expect(await screen.findByText('Kayak')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open Plan Board' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Help plan it' })).toBeNull();
  });

  it('CREW-03 someone who can’t make it isn’t asked to help', async () => {
    open(venture(), 't1');
    expect(await screen.findByText('Keep this private link to change your answer on another device.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Help plan it' })).toBeNull();
  });
});
