import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { PlannerReminders, Reminders } from './Reminders';

const AGENTS = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)', android: 'Mozilla/5.0 (Linux; Android 16; Pixel 10)',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
};
const on = (agent: keyof typeof AGENTS) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(AGENTS[agent]);
const crew = (later = false) => render(<Reminders label="Get a reminder" note="Note." token="grouptokengrouptoken" later={later} />);
const link = (name: string) => screen.queryByRole('link', { name, hidden: true });
const FILE = '/invite/grouptokengrouptoken/calendar.ics?file';

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('Reminders', () => {
  it('CREW-11: on an iPhone, Subscribe opens the calendar app and Add to calendar gets the file', () => {
    on('iphone');
    crew();
    const row = screen.getByRole('button', { name: 'Get a reminder' });
    expect(row.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(link('Subscribe')?.getAttribute('href')).toBe(`webcal://${window.location.host}/invite/grouptokengrouptoken/calendar.ics`);
    expect(link('Add to calendar')?.getAttribute('href')).toBe(FILE);
  });

  it('CREW-11: on Android there’s only the file, and nothing at all while there’s no date to add', () => {
    on('android');
    crew();
    expect(link('Subscribe')).toBeNull();
    expect(link('Add to calendar')?.getAttribute('href')).toBe(FILE);
    cleanup();
    expect(crew(true).container.innerHTML).toBe('');
  });

  it('CREW-11: on other computers Subscribe says it opens Google Calendar', () => {
    on('windows');
    crew();
    const url = new URL(link('Subscribe in Google Calendar')!.getAttribute('href')!);
    expect(url.host).toBe('calendar.google.com');
    expect(url.searchParams.get('cid')).toBe(`webcal://${window.location.host}/invite/grouptokengrouptoken/calendar.ics`);
  });

  it('CREW-11: each tap is counted for the pilot, and opening the section isn’t one', () => {
    on('iphone');
    const onTap = vi.fn();
    render(<Reminders label="Get a reminder" note="Note." token="grouptokengrouptoken" onTap={onTap} />);
    fireEvent.click(screen.getByRole('button', { name: 'Get a reminder' }));
    expect(onTap).not.toHaveBeenCalled();
    for (const name of ['Subscribe', 'Add to calendar']) fireEvent.click(link(name)!);
    expect(onTap.mock.calls).toEqual([['subscribe_tapped'], ['add_to_calendar_tapped']]);
  });

  it('CREW-12: the Planner’s calendar has its own address, made once when opened, and a failure can be retried', async () => {
    on('iphone');
    const repo = fakeRepo({ id: 'u1', email: 'a@b.c' });
    const show = () => render(<StoreProvider repo={repo}><PlannerReminders ventureId="v1" /></StoreProvider>);
    show();
    const row = await screen.findByRole('button', { name: 'Add to my calendar' });
    expect(repo.calls.filter((c) => c.startsWith('plannerCalendar'))).toEqual([]);
    repo.failNext = true;
    fireEvent.click(row);
    expect((await screen.findByRole('alert')).textContent).toContain('try again');
    fireEvent.click(row);
    fireEvent.click(row);
    await waitFor(() => expect(link('Subscribe')?.getAttribute('href')).toBe(`webcal://${window.location.host}/invite/calendar-of-v1/calendar.ics`));
    cleanup();
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add to my calendar' }));
    expect(link('Add to calendar')?.getAttribute('href')).toBe('/invite/calendar-of-v1/calendar.ics?file');
    expect(repo.calls.filter((c) => c.startsWith('plannerCalendar'))).toHaveLength(2);
  });
});
