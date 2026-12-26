import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeRepo, FAKE_CODE, type FakeRepo } from '../cloud/fakeRepo';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deviceTimeZone, timeZoneOptionLabel } from '../domain/timeZone';
import { StoreProvider, useStore } from '../state/store';
import { formatLocalTime } from './common';
import { NewTrip } from './NewTrip';
import { useRoute } from './router';
import { SignInScreen } from './SignIn';

function TripState() {
  const { data } = useStore();
  return <output data-testid="saved-trips">{JSON.stringify(data.trips)}</output>;
}

function startAtSchedule(idea: string) {
  render(
    <StoreProvider>
      <NewTrip />
      <TripState />
    </StoreProvider>,
  );
  expect(screen.getByRole('heading', { name: 'Set the Scene' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Destination, spot or vibe'), { target: { value: idea } });
  next();
}

function next() {
  fireEvent.click(screen.getByRole('button', { name: 'Pick dates →' }));
}

function launch() {
  fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' }));
}

function savedTrips() {
  return JSON.parse(screen.getByTestId('saved-trips').textContent ?? '[]');
}

function calendarDate(daysAhead: number) {
  const now = new Date();
  now.setDate(now.getDate() + daysAhead);
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const iso = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  const label = date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const long = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const month = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return { iso, buttonName: `Select ${label}`, long, month };
}

/** Shows enough months to hold `date`: the calendars scroll, adding a year at a time. */
function showMonth(date: ReturnType<typeof calendarDate>) {
  for (let i = 0; i < 5 && !screen.queryByText(date.month); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Show more months' }));
  }
}

function selectCalendarDate(date: ReturnType<typeof calendarDate>, endpoint?: string) {
  if (endpoint) fireEvent.click(screen.getByRole('button', { name: new RegExp(endpoint) }));
  showMonth(date);
  fireEvent.click(screen.getByRole('button', { name: date.buttonName }));
}

/** A day on the proposed-dates calendar, named "<long date>, <state>". */
function proposalDay(date: ReturnType<typeof calendarDate>) {
  showMonth(date);
  return screen.getByRole('button', { name: new RegExp(`^${date.long},`) });
}

function tapProposal(date: ReturnType<typeof calendarDate>) {
  fireEvent.click(proposalDay(date));
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('Venture creation wizard', () => {
  it('LAUNCH-01 starts with a name, stamps it on the card friends see, and needs no place', () => {
    render(<StoreProvider><NewTrip /><TripState /></StoreProvider>);
    const card = () => document.querySelector('.idea-card svg')!.innerHTML;
    const blank = card();
    next();
    expect(screen.getByRole('alert').textContent).toBe('Add a destination, a spot, or a vibe.');
    expect(document.activeElement).toBe(screen.getByLabelText('Destination, spot or vibe'));
    fireEvent.click(screen.getByRole('button', { name: 'Game night' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect((screen.getByLabelText('Destination, spot or vibe') as HTMLInputElement).value).toBe('Game night');
    expect(screen.getByRole('button', { name: 'Game night' }).getAttribute('aria-pressed')).toBe('true');
    expect(card()).not.toBe(blank);
    next();
    launch();
    expect(savedTrips()[0]).toMatchObject({ name: 'Game night', destination: '' });
  });

  it('LAUNCH-01 opens a draft saved when only the place was needed, with the place as its name', () => {
    const old = { destination: 'Tahoe', name: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD', whenMode: 'date', date: calendarDate(4).iso, endDate: '', startTime: '', endTime: '', singleDay: true, adults: 1, children: 0 };
    localStorage.setItem('atlas:draft:v1', JSON.stringify({ draft: old, step: 'where', launchId: 'v1' }));
    render(<StoreProvider><NewTrip /></StoreProvider>);
    expect((screen.getByLabelText('Destination, spot or vibe') as HTMLInputElement).value).toBe('Tahoe');
    expect((screen.getByLabelText(/^Where/) as HTMLInputElement).value).toBe('');
  });

  it('LAUNCH-03 has two steps, and Schedule ends with Launch Venture', () => {
    startAtSchedule('Thanksgiving');
    expect(screen.getByRole('heading', { name: 'Schedule' })).toBeTruthy();
    expect(screen.getByText('Step 2 of 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Set the Scene' }).textContent).toContain('Thanksgiving');
    expect(screen.queryByRole('button', { name: 'Pick dates →' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Launch Venture' })).toBeTruthy();
    // The Crew and Budget & Launch steps are gone (PRD v0.41).
    expect(screen.queryByRole('button', { name: 'Skip for now' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Invite card preview' })).toBeNull();
    expect(screen.queryByLabelText('Adults')).toBeNull();
  });

  it('shows the adaptive date modes and their fields', () => {
    startAtSchedule("Mom's House");
    expect(screen.getByRole('button', { name: calendarDate(0).buttonName }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'SET FOR DATE DECISION' }));
    expect(screen.getByRole('heading', { name: 'How long? (optional)' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Length (optional)' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Which dates could work?' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Proposed dates' })).toBeTruthy();
    expect(screen.getByLabelText(/Opt in by/)).toBeTruthy();
    expect(screen.queryByLabelText(/Ideal length/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'SET A DATE' }));
    expect(screen.getByRole('group', { name: 'Venture dates' })).toBeTruthy();
    expect(document.querySelector('.month-calendar')).toBeTruthy();
    expect(document.querySelector('.mc-scroll')).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Single day / evening' })).toHaveProperty('checked', true);
    expect(screen.queryByLabelText('Start time')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add times' }));
    expect(screen.getByLabelText('Start time').closest('.when-time-row')).toBeTruthy();
  });

  it('LAUNCH-04 launches a fixed evening with no budget and a headcount of one adult', () => {
    startAtSchedule('Mom’s House');
    const date = calendarDate(4);
    selectCalendarDate(date);
    fireEvent.click(screen.getByRole('button', { name: 'Add times' }));
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '18:00' } });
    fireEvent.change(screen.getByLabelText('End time'), { target: { value: '21:00' } });
    expect(savedTrips()).toEqual([]);
    launch();

    const [trip] = savedTrips();
    expect(trip).toMatchObject({ budgetTotal: null, currency: 'USD', travelers: { adults: 1, children: 0 } });
    expect(trip.availability).toBeUndefined();
    expect(trip.dateOptions[0]).toMatchObject({ start: date.iso, end: date.iso, startTime: '18:00', endTime: '21:00' });
    expect(trip.chosenDateId).toBe(trip.dateOptions[0].id);
    expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`);
  });

  it('LAUNCH-02 saves a single evening that runs past midnight', () => {
    startAtSchedule('Rooftop countdown');
    const date = calendarDate(4);
    selectCalendarDate(date);
    fireEvent.click(screen.getByRole('button', { name: 'Add times' }));
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '21:00' } });
    fireEvent.change(screen.getByLabelText('End time'), { target: { value: '01:00' } });
    expect(screen.getByText(`Ends ${formatLocalTime('01:00')} the next day.`)).toBeTruthy();
    launch();
    expect(savedTrips()[0].dateOptions[0]).toMatchObject({ start: date.iso, end: date.iso, startTime: '21:00', endTime: '01:00' });
  });

  it('saves a fixed multi-day Venture', () => {
    startAtSchedule('Family weekend');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Single day / evening' }));
    const start = calendarDate(4);
    const end = calendarDate(7);
    selectCalendarDate(start, 'Start date');
    selectCalendarDate(end);
    launch();
    expect(savedTrips()[0].dateOptions[0]).toMatchObject({ start: start.iso, end: end.iso });
  });

  it('LAUNCH-03 proposes ranges with a struck day and a length, and saves them', () => {
    startAtSchedule('Cabin weekend');
    fireEvent.click(screen.getByRole('button', { name: 'SET FOR DATE DECISION' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nights' }));
    expect((screen.getByLabelText('Number of nights') as HTMLInputElement).value).toBe('2');
    const [d4, d6, d9, d12, d13] = [4, 6, 9, 12, 13].map(calendarDate);
    tapProposal(d4);
    expect(screen.getByText(/Tap the last day/)).toBeTruthy();
    tapProposal(d9);
    expect(proposalDay(d6).getAttribute('aria-label')).toBe(`${d6.long}, proposed`);
    tapProposal(d6);
    expect(proposalDay(d6).getAttribute('aria-label')).toBe(`${d6.long}, struck out`);
    tapProposal(d12);
    tapProposal(d13);
    const runs = screen.getByRole('list', { name: 'Proposed date ranges' });
    expect(runs.querySelectorAll('li')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText(/^Opt in by/), { target: { value: `${calendarDate(2).iso}T18:00` } });
    launch();

    const [trip] = savedTrips();
    expect(trip.dateOptions).toEqual([]);
    expect(trip.availability).toMatchObject({
      earliestDeparture: d4.iso,
      latestReturn: d13.iso,
      optInBy: `${calendarDate(2).iso}T18:00`,
      proposedRanges: [{ start: d4.iso, end: d9.iso }, { start: d12.iso, end: d13.iso }],
      struckDays: [d6.iso],
      lengthNights: 2,
    });
    expect(trip.availability.excludedRanges).toHaveLength(2);
    expect(trip.constraints.preferredNights).toBe(2);
    expect(window.location.pathname).toBe(`/ventures/${trip.id}/plan`);
  });

  it('LAUNCH-03 needs a proposed day and Opt in by before launch', () => {
    startAtSchedule('Thanksgiving');
    fireEvent.click(screen.getByRole('button', { name: 'SET FOR DATE DECISION' }));
    launch();
    expect(screen.getByText('Propose at least one day.')).toBeTruthy();
    expect(screen.getByText('Set an Opt in by deadline.')).toBeTruthy();
    expect(savedTrips()).toEqual([]);
  });

  it('LAUNCH-03 with a length set, needs a run of days long enough to hold it', () => {
    startAtSchedule('Lake house');
    fireEvent.click(screen.getByRole('button', { name: 'SET FOR DATE DECISION' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nights' }));
    fireEvent.change(screen.getByLabelText('Number of nights'), { target: { value: '3' } });
    tapProposal(calendarDate(4));
    tapProposal(calendarDate(5));
    fireEvent.click(screen.getByRole('button', { name: 'In 3 days' }));
    launch();
    expect(screen.getByText('For 3 nights, propose at least 4 days in a row.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'One day or evening' }));
    launch();
    expect(savedTrips()[0].availability).toMatchObject({ lengthNights: 0 });
  });

  it('D10 defaults to the device time zone', () => {
    render(
      <StoreProvider>
        <NewTrip />
        <TripState />
      </StoreProvider>,
    );
    fireEvent.change(screen.getByLabelText('Destination, spot or vibe'), { target: { value: 'Mom’s House' } });
    next();
    const zone = screen.getByLabelText(/^Time zone/) as HTMLSelectElement;
    expect(zone.value).toBe(deviceTimeZone());
    expect(zone.closest('details')?.open).toBe(false);
    const date = calendarDate(4);
    selectCalendarDate(date);
    fireEvent.click(screen.getByRole('button', { name: 'Add times' }));
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '18:00' } });
    launch();
    expect(savedTrips()[0].timeZone).toBe(deviceTimeZone());
  });

  it('D10 saves another time zone and sets the deadline shortcut in it', () => {
    const other = deviceTimeZone() === 'Asia/Tokyo' ? 'America/Los_Angeles' : 'Asia/Tokyo';
    vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 10, 22, 12, 0));
    render(
      <StoreProvider>
        <NewTrip />
        <TripState />
      </StoreProvider>,
    );
    fireEvent.change(screen.getByLabelText('Destination, spot or vibe'), { target: { value: 'Thanksgiving' } });
    next();
    fireEvent.change(screen.getByLabelText(/^Time zone/), { target: { value: other } });
    expect(screen.getByText(`Times are in ${timeZoneOptionLabel(other)}`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'SET FOR DATE DECISION' }));
    tapProposal(calendarDate(4));
    tapProposal(calendarDate(6));
    fireEvent.click(screen.getByRole('button', { name: 'In 24 hours' }));
    const cutoff = other === 'Asia/Tokyo' ? '2026-11-23T21:00' : '2026-11-23T04:00';
    expect((screen.getByLabelText(/^Opt in by/) as HTMLInputElement).value).toBe(cutoff);
    launch();
    const [trip] = savedTrips();
    expect(trip.timeZone).toBe(other);
    expect(trip.availability.optInBy).toBe(cutoff);
  });
});

/** The wizard and the log in screen, switched by the route as the app does. */
function Routed() {
  const route = useRoute();
  return route.page === 'login' ? <SignInScreen next={route.next} /> : <NewTrip />;
}

describe('M1 sign-in at launch', () => {
  async function wizardWithAccount(repo: FakeRepo) {
    window.history.replaceState(null, '', '/new');
    render(
      <StoreProvider repo={repo}>
        <Routed />
        <TripState />
      </StoreProvider>,
    );
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(/^Where/), { target: { value: 'Tahoe' } });
    fireEvent.change(screen.getByLabelText('Destination, spot or vibe'), { target: { value: 'Ski weekend' } });
    next();
    selectCalendarDate(calendarDate(9));
  }

  it('LAUNCH-05 asks a signed-out Planner to sign in at launch, keeps the draft, and launches only on Launch Venture', async () => {
    const repo = fakeRepo();
    repo.profiles.set('user-dot@example.test', { displayName: 'Dot', photoUrl: null });
    await wizardWithAccount(repo);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' })));
    // The draft is saved, then the log in screen opens on its own page (PRD v0.40).
    expect(JSON.parse(localStorage.getItem('atlas:draft:v1')!)).toMatchObject({ step: 'when', draft: { name: 'Ski weekend', date: calendarDate(9).iso } });
    expect(window.location.pathname + window.location.search).toBe('/login?next=%2Fnew');
    expect(screen.getByRole('heading', { name: 'Log in or sign up' })).toBeTruthy();
    expect(screen.getByText('Your draft is saved. Nothing is shared until you launch.')).toBeTruthy();
    expect(repo.calls.some((c) => c.startsWith('launchVenture'))).toBe(false);

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'dot@example.test' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Email me a code' })));
    expect(repo.sentCodes).toEqual(['dot@example.test']);
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: FAKE_CODE } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Log in' })));
    // Back at the wizard: signing in alone shares and launches nothing; the same draft is waiting.
    expect(window.location.pathname).toBe('/new');
    expect(screen.queryByRole('heading', { name: 'Log in or sign up' })).toBeNull();
    expect(screen.getByText(/You’re signed in as/).textContent).toContain('dot@example.test');
    expect(screen.getByRole('heading', { name: 'Schedule' })).toBeTruthy();
    expect(screen.getByRole('button', { name: calendarDate(9).buttonName }).getAttribute('aria-pressed')).toBe('true');
    expect(repo.calls.some((c) => c.startsWith('launchVenture'))).toBe(false);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' })));
    const [row] = [...repo.rows.values()];
    expect(row).toMatchObject({ title: 'Ski weekend', destination: 'Tahoe', budget_amount: null, schedule_start_date: calendarDate(9).iso });
    expect(row.launched_at).not.toBeNull();
    expect(localStorage.getItem('atlas:draft:v1')).toBeNull();
    expect(window.location.pathname).toBe(`/ventures/${row.id}/plan`);
  });

  it('LAUNCH-05 Back to your draft returns to the same draft, and a reload keeps it', async () => {
    const repo = fakeRepo();
    await wizardWithAccount(repo);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' })));
    const savedId = JSON.parse(localStorage.getItem('atlas:draft:v1')!).launchId;
    await act(async () => fireEvent.click(screen.getByRole('link', { name: 'Back to your draft' })));
    expect(window.location.pathname).toBe('/new');
    expect(screen.getByRole('heading', { name: 'Schedule' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Set the Scene' }).textContent).toContain('Ski weekend');
    expect(screen.queryByText(/You’re signed in as/)).toBeNull();
    cleanup();

    // Signed in elsewhere, then reopened: the wizard comes back at the same step and Venture ID.
    await act(() => repo.verifyCode('dot@example.test', FAKE_CODE).then(() => undefined));
    render(
      <StoreProvider repo={repo}>
        <Routed />
      </StoreProvider>,
    );
    await act(async () => {});
    expect(screen.getByRole('heading', { name: 'Schedule' })).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' })));
    expect([...repo.rows.keys()]).toEqual([savedId]);
  });

  it('LAUNCH-05 shows a failed launch and launches the same Venture on retry', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await wizardWithAccount(repo);
    repo.failNext = true;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' })));
    expect(screen.getByRole('alert').textContent).toContain('Failed to fetch');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Launch Venture' })));
    const launches = repo.calls.filter((c) => c.startsWith('launchVenture'));
    expect(launches).toHaveLength(2);
    expect(launches[1]).toBe(launches[0]);
    expect(repo.rows.size).toBe(1);
  });

  it('LAUNCH-05 a double-tapped Launch Venture creates one Venture', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    await wizardWithAccount(repo);
    const button = screen.getByRole('button', { name: 'Launch Venture' });
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(repo.rows.size).toBe(1);
    expect(new Set(repo.calls.filter((c) => c.startsWith('launchVenture'))).size).toBe(1);
  });
});
