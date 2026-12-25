import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { createTrip } from '../domain/factory';
import { inOrder, TripList } from './TripList';
import { App } from '../App';
import { NoticesProvider } from './Notices';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('Homepage', () => {
  it('LAUNCH-01 puts the soonest Venture first, then open dates, then the ones that are over', () => {
    const trip = (name: string, start = '', end = start) => createTrip({
      name, destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 1, children: 0, flexibility: '',
      dateOptions: start ? [{ label: '', start, end, flightPerPerson: null, flightStatus: 'estimated', notes: '' }] : [],
    });
    const all = [trip('Long over', '2027-01-02'), trip('Later', '2027-06-01'), trip('Undecided'), trip('Under way', '2027-03-01', '2027-03-05'), trip('Just over', '2027-03-01', '2027-03-02')];
    const { next, rest } = inOrder(all, '2027-03-03');
    expect(next?.name).toBe('Under way');
    expect(rest.map((t) => t.name)).toEqual(['Later', 'Undecided', 'Just over', 'Long over']);
    expect(inOrder([all[0]], '2027-03-03')).toEqual({ next: null, rest: [all[0]] });
  });

  it('LAUNCH-05 signed out, offers Log in beside Start a Venture', async () => {
    render(<StoreProvider repo={fakeRepo()}><TripList /></StoreProvider>);
    await act(async () => {});
    expect(screen.getByRole('link', { name: /Start a Venture/ }).getAttribute('href')).toBe('/new');
    expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toMatch(/^\/login/);
  });

  it('LAUNCH-05 signed in, shows no Log in', async () => {
    render(<StoreProvider repo={fakeRepo({ id: 'u1', email: 'dot@example.test' })}><TripList /></StoreProvider>);
    await act(async () => {});
    expect(screen.getByRole('link', { name: /Start a Venture/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull();
  });

  const withNotices = () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    repo.notices = {
      asked: [{ ventureId: 'v1', title: 'Dim Sum', count: 1, name: 'Omar', back: false },
        { ventureId: 'v2', title: 'Cabin weekend', count: 2, name: 'Linda', back: true }],
      letIn: [{ token: 'g3', title: 'Picnic', planner: 'Maya', back: false }, { token: 'g4', title: 'Sushi', planner: 'Ray', back: true }],
    };
    return repo;
  };

  it('CREW-04 CREW-05 CREW-08 Home shows who is asking and where this person was let in', async () => {
    render(<StoreProvider repo={withNotices()}><NoticesProvider at="/"><TripList /></NoticesProvider></StoreProvider>);
    const list = await screen.findByRole('region', { name: 'Waiting on you' });
    expect([...list.querySelectorAll('li p')].map((p) => p.textContent)).toEqual([
      'There’s room for you in Picnic.', 'Ray let you back into Sushi.',
      'Omar asked to join Dim Sum.', '2 people asked to come back to Cabin weekend.']);
    expect(screen.getByRole('link', { name: 'Answer the invitation to Picnic' }).getAttribute('href')).toBe('/invite/g3');
    expect(screen.getByRole('link', { name: 'Review requests for Dim Sum' }).getAttribute('href')).toBe('/ventures/v1/plan');
  });

  it('CREW-05 the number beside Home counts everyone waiting, and clears once they are answered', async () => {
    const repo = withNotices();
    render(<StoreProvider repo={repo}><App /></StoreProvider>);
    expect((await screen.findAllByRole('link', { name: 'Home, 5 waiting on you' })).length).toBeGreaterThan(0);
    repo.notices = { asked: [], letIn: [] };
    document.dispatchEvent(new Event('visibilitychange'));
    expect((await screen.findAllByRole('link', { name: 'Home' })).length).toBeGreaterThan(0);
  });
});
