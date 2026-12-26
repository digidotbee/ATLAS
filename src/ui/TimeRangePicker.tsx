import { useId, useState } from 'react';
import { Clock } from 'lucide-react';
import { Reveal } from './Reveal';
import { Field, formatLocalTime } from './common';

/** Shortcuts for the usual parts of a day. All day is also what opening the times fills in. */
export const TIME_PRESETS = [
  { label: 'Morning', start: '09:00', end: '12:00' },
  { label: 'Afternoon', start: '12:00', end: '17:00' },
  { label: 'Evening', start: '18:00', end: '22:00' },
  { label: 'All day', start: '10:00', end: '20:00' },
] as const;

export const DEFAULT_TIMES = { start: '10:00', end: '20:00' } as const;

/** Every half hour of the day, as HH:MM. */
export const HALF_HOURS: string[] = Array.from({ length: 48 }, (_, i) =>
  `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const fromMinutes = (total: number) => {
  const m = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/**
 * When a new start reaches past a same-day end, the end moves to an hour after it,
 * so the Venture doesn't quietly run into the next day. An end the Planner set
 * past midnight on purpose stays (LAUNCH-02).
 */
export function shiftEnd(oldStart: string, newStart: string, end: string): string {
  if (!newStart || !end) return end;
  const overnight = !!oldStart && toMinutes(end) < toMinutes(oldStart);
  if (overnight || toMinutes(end) > toMinutes(newStart)) return end;
  return fromMinutes(toMinutes(newStart) + 60);
}

/** The half-hour list, plus a saved time that isn't on it (an older draft's 7:15). */
function optionsFor(value: string): string[] {
  return !value || HALF_HOURS.includes(value) ? HALF_HOURS : [...HALF_HOURS, value].sort();
}

/** "9 AM", or "9:30 AM" off the hour, so four presets fit two to a row on a phone. */
function shortTime(time: string) {
  return time.endsWith(':00')
    ? new Date(`2000-01-01T${time}`).toLocaleTimeString(undefined, { hour: 'numeric' })
    : formatLocalTime(time);
}

function presetText(start: string, end: string) {
  return `${shortTime(start)} – ${shortTime(end)}`;
}

interface Props {
  startTime: string;
  endTime: string;
  onChange: (times: { startTime: string; endTime: string }) => void;
}

/**
 * Optional times behind **Add times** (LAUNCH-02). Opening fills in 10 AM to 8 PM;
 * the Planner picks a preset or a half hour from a list, and never types a time.
 */
export function TimeRangePicker({ startTime, endTime, onChange }: Props) {
  const [open, setOpen] = useState(() => !!(startTime || endTime));
  const presetsId = useId();
  return (
    <div className="time-range">
      <Reveal open={!open} lazy>
        <button type="button" className="time-range-add" aria-expanded={false} onClick={() => {
          setOpen(true);
          onChange({ startTime: DEFAULT_TIMES.start, endTime: DEFAULT_TIMES.end });
        }}>
          <Clock size={17} aria-hidden />Add times
        </button>
      </Reveal>
      <Reveal open={open} lazy><div className="stack-sm">
        <div className="time-range-head">
          <span className="time-range-label" id={presetsId}><Clock size={17} aria-hidden />Times</span>
          <button type="button" className="time-range-remove" onClick={() => {
            setOpen(false);
            onChange({ startTime: '', endTime: '' });
          }}>Remove times</button>
        </div>
        <div className="chips" role="group" aria-labelledby={presetsId}>
          {TIME_PRESETS.map(p => {
            const on = p.start === startTime && p.end === endTime;
            return (
              <button key={p.label} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on}
                aria-label={`${p.label}, ${presetText(p.start, p.end)}`}
                onClick={() => onChange({ startTime: p.start, endTime: p.end })}>
                {p.label}<span className="chip-time" aria-hidden>{presetText(p.start, p.end)}</span>
              </button>
            );
          })}
        </div>
        <div className="grid-2 when-time-row">
          <Field label="Start time">
            <select value={startTime} onChange={e => {
              const next = e.target.value;
              onChange({ startTime: next, endTime: shiftEnd(startTime, next, endTime) });
            }}>
              <option value="">No start time</option>
              {optionsFor(startTime).map(t => <option key={t} value={t}>{formatLocalTime(t)}</option>)}
            </select>
          </Field>
          <Field label="End time">
            <select value={endTime} onChange={e => onChange({ startTime, endTime: e.target.value })}>
              <option value="">No end time</option>
              {optionsFor(endTime).map(t => <option key={t} value={t}>{formatLocalTime(t)}</option>)}
            </select>
          </Field>
        </div>
      </div></Reveal>
    </div>
  );
}
