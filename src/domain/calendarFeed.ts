/**
 * A Venture's calendar (CREW-11, CREW-12; docs/calendar-reminders.md), as iCalendar text (RFC 5545). The
 * person's own calendar app reads it and reminds them; ifcancan sends nothing (D4).
 *
 * Deadlines and set times are written as exact moments in UTC, worked out in the Venture's time zone, so
 * every calendar app places them alike without a zone table. A date with no times is an all-day event.
 */
import { addDays } from './calendarDays';
import { instantOf, ventureTimeZone, wallTimeAt } from './timeZone';

/** What `calendar_feed()` returns (supabase/migrations/20261229060000_calendar_feeds.sql). */
export interface CalendarFeed {
  uid: string;
  title: string;
  planner: string;
  time_zone: string;
  group_token: string;
  start: string | null;
  end: string | null;
  start_time: string | null;
  end_time: string | null;
  opt_in_by: string | null;
  rsvp_by: string | null;
  cancelled: boolean;
  changed_at: string;
  /** Only in the Planner's own calendar. */
  venture_id: string | null;
}

interface CalendarEvent {
  kind: string;
  summary: string;
  description: string;
  url: string;
  /** Exact moments, or all-day dates with the day after the last. */
  start: number | string;
  end?: number | string;
  /** Minutes before the start; each alarm says the summary. */
  alarms: number[];
  cancelled?: boolean;
}

const MINUTE = 60_000;
/** Counting versions from here keeps SEQUENCE inside a 32-bit number until 2094. */
const SEQUENCE_FROM = Date.UTC(2026, 0, 1);

const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
const utc = (instant: number) => new Date(instant).toISOString().replace(/[-:]|\.\d{3}/g, '');
const dateOnly = (iso: string) => iso.replace(/-/g, '');

/** Lines longer than 75 bytes continue on the next, after a space, never inside a character. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      out += '\r\n ';
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

/** Minutes from 10 AM, `days` days before that day in the Venture's zone, to `instant`. */
function sinceMorning(instant: number, zone: string, days: number): number {
  const morning = instantOf(`${addDays(wallTimeAt(instant, zone).slice(0, 10), -days)}T10:00`, zone);
  return morning === null ? days * 1440 : Math.round((instant - morning) / MINUTE);
}

function eventsOf(feed: CalendarFeed, origin: string, now: number): CalendarEvent[] {
  const zone = ventureTimeZone({ timeZone: feed.time_zone });
  const title = feed.title.trim() || 'Your Venture';
  const invite = `${origin}/invite/${feed.group_token}`;
  const board = feed.venture_id ? `${origin}/ventures/${feed.venture_id}/plan` : null;
  const about = { url: board ?? invite, description: `${feed.planner ? `Planned by ${feed.planner}. ` : ''}${board ?? invite}` };
  const events: CalendarEvent[] = [];

  const deadline = (kind: string, at: string, summary: string) => {
    const instant = Date.parse(at);
    if (Number.isNaN(instant)) return;
    // A quarter of an hour that ends at the deadline, so 11:59 PM stays on its own day.
    const start = instant - 15 * MINUTE;
    // The day before at 10 AM, not at the deadline's own hour, which is usually near midnight.
    events.push({ ...about, kind, summary, start, end: instant, alarms: [sinceMorning(start, zone, 1)] });
    const checkIn = instantOf(`${addDays(wallTimeAt(instant, zone).slice(0, 10), -2)}T10:00`, zone);
    if (board && !feed.cancelled && checkIn !== null) {
      events.push({ ...about, kind: `${kind}-check-in`, summary: `Check in with your Crew: ${title}`, start: checkIn, end: checkIn + 15 * MINUTE, alarms: [0] });
    }
  };

  if (feed.opt_in_by) deadline('dates', feed.opt_in_by, `Pick your dates for ${title}`);
  if (feed.rsvp_by) deadline('rsvp', feed.rsvp_by, `RSVP for ${title}`);
  if (feed.start) {
    const last = feed.end || feed.start;
    const startsAt = feed.start_time ? instantOf(`${feed.start}T${feed.start_time}`, zone) : null;
    // On a single day, an end before the start is the next day (PRD v0.25).
    const overnight = last === feed.start && !!feed.start_time && !!feed.end_time && feed.end_time <= feed.start_time;
    const endsAt = feed.end_time ? instantOf(`${overnight ? addDays(last, 1) : last}T${feed.end_time}`, zone) : null;
    // Several days with no end time stay all-day, so the calendar shows every one of them.
    if (startsAt !== null && (endsAt !== null || last === feed.start)) {
      events.push({ ...about, kind: 'venture', summary: title, start: startsAt, end: endsAt ?? undefined, alarms: [1440, 120] });
    } else {
      // An all-day event starts at midnight, so 14 hours before it is 10 AM the day before.
      events.push({ ...about, kind: 'venture', summary: title, start: feed.start, end: addDays(last, 1), alarms: [840] });
    }
  }
  if (!feed.cancelled) return events;
  // A cancelled Venture's events stay, marked, until it would have been over; then the calendar is empty (D22).
  const over = feed.start
    ? (instantOf(`${addDays(feed.end || feed.start, 1)}T00:00`, zone) ?? 0)
    : Date.parse(feed.opt_in_by ?? '') || 0;
  return over <= now ? [] : events.map((e) => ({ ...e, summary: `Cancelled: ${title}`, alarms: [], cancelled: true }));
}

/** The calendar as text. Without a feed it's empty, which clears a deleted Venture from a subscribed calendar. */
export function calendarText(feed: CalendarFeed | null, origin: string, now = Date.now()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ifcancan//Venture//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'REFRESH-INTERVAL;VALUE=DURATION:PT4H', 'X-PUBLISHED-TTL:PT4H'];
  if (feed) {
    const changed = Date.parse(feed.changed_at) || now;
    lines.push(`X-WR-CALNAME:${escapeText(feed.title.trim() || 'ifcancan')}`, `X-WR-TIMEZONE:${ventureTimeZone({ timeZone: feed.time_zone })}`);
    for (const e of eventsOf(feed, origin, now)) {
      lines.push('BEGIN:VEVENT', `UID:${e.kind}-${feed.uid}@ifcancan`, `DTSTAMP:${utc(changed)}`, `LAST-MODIFIED:${utc(changed)}`,
        `SEQUENCE:${Math.max(0, Math.floor((changed - SEQUENCE_FROM) / 1000))}`,
        typeof e.start === 'string' ? `DTSTART;VALUE=DATE:${dateOnly(e.start)}` : `DTSTART:${utc(e.start)}`);
      if (e.end !== undefined) lines.push(typeof e.end === 'string' ? `DTEND;VALUE=DATE:${dateOnly(e.end)}` : `DTEND:${utc(e.end)}`);
      lines.push(`SUMMARY:${escapeText(e.summary)}`, `DESCRIPTION:${escapeText(e.description)}`, `URL:${e.url}`,
        `STATUS:${e.cancelled ? 'CANCELLED' : 'CONFIRMED'}`, 'TRANSP:TRANSPARENT');
      for (const minutes of e.alarms) {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.summary)}`, `TRIGGER:${minutes ? '-' : ''}PT${minutes}M`, 'END:VALARM');
      }
      lines.push('END:VEVENT');
    }
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
