import { describe, expect, it } from 'vitest';
import { byPart, dividesDay, partOf, validWhen } from './dayParts';

describe('Times within a day', () => {
  it('BOARD-06 puts an exact time in the part of the day that holds it', () => {
    expect(['00:30', '11:59', '12:00', '16:59', '17:00', 'evening', '', 'noonish', null].map(partOf))
      .toEqual(['morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', null, null, null]);
  });

  it('BOARD-06 orders a day by part, exact times first, and what has no time last', () => {
    const groups = byPart(['', 'evening', '19:00', '09:30', '17:30'], (w) => w);
    expect(groups).toEqual([
      { part: 'morning', items: ['09:30'] },
      { part: 'evening', items: ['17:30', '19:00', 'evening'] },
      { part: null, items: [''] },
    ]);
  });

  it('BOARD-06 divides a day only by a part of it, not by an exact time', () => {
    expect([dividesDay([null, undefined, '18:00']), dividesDay(['18:00', 'evening'])]).toEqual([false, true]);
  });

  it('BOARD-06 refuses a time it can’t read', () => {
    expect([validWhen('morning'), validWhen('09:30'), validWhen('9:30'), validWhen('25:00'), validWhen(9)]).toEqual([true, true, false, false, false]);
  });
});
