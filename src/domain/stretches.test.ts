import { describe, expect, it } from 'vitest';
import { rankStretches, stretchSummary } from './stretches';

const all = ['2027-06-11', '2027-06-12', '2027-06-13'];
const crew = (answers: string[][]) => answers.map((days, i) => ({ id: `m${i}`, name: `Friend ${i}`, answered: true, days }));

describe('Best stretches (DATE-01, D5)', () => {
  it('DATE-01 four for all three days and one for Saturday only, as the story reads', () => {
    const [best] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, crew([all, all, all, all, ['2027-06-12']]));
    expect(best).toMatchObject({ start: '2027-06-11', end: '2027-06-13', all: 4, part: 1 });
    expect(stretchSummary(best)).toBe('4 for all 3 days · 1 for Saturday only');
    expect(best.who.map((w) => w.label)).toEqual(['Every day works', 'Every day works', 'Every day works', 'Every day works', 'Saturday works']);
  });

  it('DATE-01 an answer for three counts three people', () => {
    const [linda, ben] = crew([all, ['2027-06-12']]);
    const [best] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, [{ ...linda, party: 3 }, { ...ben, party: 2 }]);
    expect(best).toMatchObject({ all: 3, part: 2 });
    expect(stretchSummary(best)).toBe('3 for all 3 days · 2 for Saturday only');
  });

  it('DATE-01 an edit replaces the earlier answer, so adding Friday and Sunday makes it 5 for all 3 days', () => {
    const [best] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, crew([all, all, all, all, all]));
    expect(stretchSummary(best)).toBe('5 for all 3 days');
  });

  it('DATE-01 partial answers on different days read N for part, and the stretch lists who can make which days', () => {
    const [best] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, crew([all, ['2027-06-11'], ['2027-06-12', '2027-06-13']]));
    expect(stretchSummary(best)).toBe('1 for all 3 days · 2 for part');
    expect(best.who.map((w) => `${w.name}: ${w.label}`)).toEqual([
      'Friend 0: Every day works', 'Friend 1: Friday works', 'Friend 2: Saturday–Sunday work',
    ]);
  });

  it('DATE-01 a stretch starts on any proposed day but never crosses a day that isn’t proposed', () => {
    const runs = [{ start: '2027-06-11', end: '2027-06-13' }, { start: '2027-06-15', end: '2027-06-18' }, { start: '2027-06-20', end: '2027-06-21' }];
    // June 14 and 19 aren't proposed, and June 20–21 is too short for three days. With no answers yet, earliest comes first.
    expect(rankStretches(runs, 2, []).map((s) => `${s.start}..${s.end}`))
      .toEqual(['2027-06-11..2027-06-13', '2027-06-15..2027-06-17', '2027-06-16..2027-06-18']);
  });

  it('DATE-01 ranks by everyone for all of it, then by part, then earliest first, counting each person once', () => {
    const ranked = rankStretches([{ start: '2027-06-10', end: '2027-06-14' }], 1, crew([
      ['2027-06-12', '2027-06-13'], ['2027-06-12', '2027-06-13'],
      ['2027-06-10', '2027-06-11'], ['2027-06-10', '2027-06-11'],
      ['2027-06-11', '2027-06-12', '2027-06-13', '2027-06-14'],
    ]));
    expect(ranked.map((s) => [s.start, s.all, s.part])).toEqual([
      ['2027-06-12', 3, 0], ['2027-06-10', 2, 1], ['2027-06-11', 1, 4], ['2027-06-13', 1, 2],
    ]);
    expect(stretchSummary(ranked[0])).toBe('3 for both days');
  });

  it('DATE-01 None of these work and a pending answer count for no stretch', () => {
    const members = [
      { id: 'a', name: 'Ana', answered: true, days: all },
      { id: 'b', name: 'Ben', answered: true, days: [] },
      { id: 'c', name: 'Cy', answered: false, days: [] },
    ];
    const [best] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, members);
    expect(best).toMatchObject({ all: 1, part: 0 });
    expect(best.who.map((w) => w.name)).toEqual(['Ana']);
  });

  it('DATE-01 partial answers that share more than one day still read N for part', () => {
    const [best] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, crew([all, ['2027-06-11', '2027-06-12'], ['2027-06-11', '2027-06-12']]));
    expect(stretchSummary(best)).toBe('1 for all 3 days · 2 for part');
  });

  it('DATE-01 a stretch nobody can make yet says so; one only some can make leaves out the zero', () => {
    const [empty] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, []);
    expect(stretchSummary(empty)).toBe('No one yet');
    const [some] = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 2, crew([['2027-06-12']]));
    expect(stretchSummary(some)).toBe('1 for Saturday only');
  });

  it('DATE-01 a one-day length ranks single days by how many can make them', () => {
    const ranked = rankStretches([{ start: '2027-06-11', end: '2027-06-13' }], 0, crew([all, ['2027-06-12'], ['2027-06-12', '2027-06-13']]));
    expect(ranked.map((s) => s.start)).toEqual(['2027-06-12', '2027-06-13', '2027-06-11']);
    expect(stretchSummary(ranked[0])).toBe('3 can make it');
  });

  it('DATE-01 a stretch longer than a week names a partial day by its date', () => {
    const runs = [{ start: '2027-06-11', end: '2027-06-20' }];
    const [best] = rankStretches(runs, 9, crew([['2027-06-12']]));
    expect(stretchSummary(best)).toBe('1 for Jun 12 only');
  });
});
