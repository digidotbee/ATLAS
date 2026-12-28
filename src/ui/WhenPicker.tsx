import { useId } from 'react';
import { DAY_PARTS, isClock, PART_LABELS, partOf } from '../domain/dayParts';
import { formatLocalTime } from './common';
import { Reveal } from './Reveal';
import { HALF_HOURS } from './TimeRangePicker';

/** Where **Set a time** starts, given the part already chosen. */
const STARTS = { morning: '09:00', afternoon: '12:00', evening: '18:00' } as const;

/**
 * **When?** (BOARD-06; Dot, December 28, 2026), right there as something is added: the part of the day it
 * belongs to, or an exact time from a list, so nobody types one. Optional; a second tap on a choice clears it.
 */
export function WhenPicker({ value, onChange }: { value: string | null; onChange: (when: string | null) => void }) {
  const id = useId();
  const exact = isClock(value);
  const chip = (on: boolean) => ({ type: 'button' as const, className: `chip${on ? ' on' : ''}`, 'aria-pressed': on });
  return (
    <div className="when-picker">
      <span className="field-label" id={id}>When? <span>(optional)</span></span>
      <div className="chips" role="group" aria-labelledby={id}>
        {DAY_PARTS.map((part) => (
          <button key={part} {...chip(value === part)} onClick={() => onChange(value === part ? null : part)}>{PART_LABELS[part]}</button>
        ))}
        <button {...chip(exact)} onClick={() => onChange(exact ? null : STARTS[partOf(value) ?? 'afternoon'])}>Set a time</button>
      </div>
      <Reveal open={exact} lazy>
        <select aria-label="Time" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {HALF_HOURS.map((time) => <option key={time} value={time}>{formatLocalTime(time)}</option>)}
        </select>
      </Reveal>
    </div>
  );
}
