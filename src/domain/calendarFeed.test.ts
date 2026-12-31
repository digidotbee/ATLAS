import { describe, expect, it } from 'vitest';
import { calendarText, type CalendarFeed } from './calendarFeed';

const NOW = Date.parse('2027-01-01T00:00:00Z');
const feed = (patch: Partial<CalendarFeed> = {}): CalendarFeed => ({
  uid: 'abc', title: 'Cabin weekend', planner: 'Maya', time_zone: 'America/Los_Angeles', group_token: 'grouptokengrouptoken',
  start: null, end: null, start_time: null, end_time: null, opt_in_by: null, rsvp_by: null, cancelled: false,
  changed_at: '2026-12-29T00:00:00Z', venture_id: null, ...patch,
});
const VOTING = { opt_in_by: '2027-01-09T07:59:00Z' };
const DATED = { start: '2027-01-22', end: '2027-01-24', rsvp_by: '2027-01-09T07:59:00Z' };
const text = (f: CalendarFeed | null, now = NOW) => calendarText(f, 'https://ifcancan.app', now).replace(/\r\n /g, '');
const events = (f: CalendarFeed, now = NOW) => text(f, now).split('BEGIN:VEVENT').slice(1);
const alarms = (event: string) => [...event.matchAll(/TRIGGER:(\S+)/g)].map((m) => m[1]);

describe('calendarText', () => {
  it('CREW-11: before the lock it holds Pick your dates by, with an alarm at 10 AM the day before', () => {
    const [event, ...rest] = events(feed(VOTING));
    expect(rest).toEqual([]);
    expect(event).toContain('SUMMARY:Pick your dates for Cabin weekend\r\n');
    // 11:44 to 11:59 PM on Jan 8 in Los Angeles; the alarm is Jan 7, 10 AM.
    expect(event).toContain('DTSTART:20270109T074400Z\r\nDTEND:20270109T075900Z');
    expect(alarms(event)).toEqual([`-PT${37 * 60 + 44}M`]);
  });

  it('CREW-11: a set date is all day, through its last day, beside RSVP by', () => {
    const [rsvp, venture] = events(feed(DATED));
    expect(rsvp).toContain('SUMMARY:RSVP for Cabin weekend');
    expect(venture).toContain('DTSTART;VALUE=DATE:20270122\r\nDTEND;VALUE=DATE:20270125');
    expect(alarms(venture)).toEqual(['-PT840M']);
  });

  it('CREW-11: with times it’s an exact moment in the Venture’s time zone, with alarms a day and two hours before', () => {
    const dinner = (patch: Partial<CalendarFeed>) => events(feed({ start: '2027-07-10', end: '2027-07-10', ...patch }))[0];
    expect(dinner({ start_time: '18:00', end_time: '21:00' })).toContain('DTSTART:20270711T010000Z\r\nDTEND:20270711T040000Z');
    expect(alarms(dinner({ start_time: '18:00', end_time: '21:00' }))).toEqual(['-PT1440M', '-PT120M']);
    // An end before the start is the next day; no end is just the start.
    expect(dinner({ start_time: '21:00', end_time: '01:00' })).toContain('DTEND:20270711T080000Z');
    expect(dinner({ start_time: '18:00' })).not.toContain('DTEND');
    // Three days with only a start time still show as three days.
    expect(events(feed({ ...DATED, start_time: '16:00' }))[1]).toContain('DTEND;VALUE=DATE:20270125');
  });

  it('CREW-11: it holds the group link and the Planner’s first name, and no place, attendee or organizer', () => {
    const whole = text(feed(DATED));
    expect(whole).toContain('DESCRIPTION:Planned by Maya. https://ifcancan.app/invite/grouptokengrouptoken');
    expect(whole).toContain('METHOD:PUBLISH');
    expect(whole).not.toMatch(/LOCATION|GEO|ATTENDEE|ORGANIZER|Check in/);
  });

  it('CREW-11: events keep their names, and a change has a higher version', () => {
    const ids = (t: string) => [...t.matchAll(/UID:(\S+)/g)].map((m) => m[1]);
    const version = (t: string) => Number(/SEQUENCE:(\d+)/.exec(t)![1]);
    const before = text(feed(DATED));
    const after = text(feed({ ...DATED, start: '2027-01-29', end: '2027-01-31', changed_at: '2026-12-29T00:00:05Z' }));
    expect(ids(after)).toEqual(ids(before));
    expect(version(after)).toBe(version(before) + 5);
    expect(version(after)).toBeLessThan(2 ** 31);
  });

  it('CREW-12: only the Planner’s calendar says Check in with your Crew, two days before, and opens the Plan Board', () => {
    const [deadline, checkIn] = events(feed({ ...VOTING, venture_id: 'v1' }));
    expect(deadline).toContain('URL:https://ifcancan.app/ventures/v1/plan');
    expect(checkIn).toContain('SUMMARY:Check in with your Crew: Cabin weekend');
    expect(checkIn).toContain('DTSTART:20270106T180000Z');
    expect(alarms(checkIn)).toEqual(['PT0M']);
  });

  it('CREW-13: a cancelled Venture’s events say so, without alarms or check-ins, until it would have been over', () => {
    const gone = feed({ ...DATED, cancelled: true, venture_id: 'v1' });
    const marked = events(gone);
    expect(marked).toHaveLength(2);
    for (const event of marked) {
      expect(event).toContain('SUMMARY:Cancelled: Cabin weekend');
      expect(event).toContain('STATUS:CANCELLED');
      expect(alarms(event)).toEqual([]);
    }
    expect(events(gone, Date.parse('2027-01-25T07:59:00Z'))).toHaveLength(2);
    expect(events(gone, Date.parse('2027-01-25T08:00:00Z'))).toEqual([]);
    expect(events(feed({ ...VOTING, cancelled: true }), Date.parse('2027-01-09T07:59:00Z'))).toEqual([]);
  });

  it('CREW-14: with nothing behind the address the calendar is valid and empty', () => {
    expect(text(null)).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
    expect(text(null)).not.toContain('VEVENT');
  });

  it('CREW-11: titles are escaped, and long lines fold at 75 bytes without splitting a character', () => {
    const raw = calendarText(feed({ ...DATED, title: `Sun, sea; and\nBEGIN:VALARM ${'🏖️ā'.repeat(30)}` }), 'https://ifcancan.app', NOW);
    expect(raw.replace(/\r\n /g, '')).toContain('SUMMARY:Sun\\, sea\\; and\\nBEGIN:VALARM 🏖️ā');
    for (const line of raw.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(raw).not.toContain('\uFFFD');
  });
});
