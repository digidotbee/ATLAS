import { boardSchedule } from './boardSchedule';
import { describe, expect, it } from 'vitest';
import { boardEntries, createDecision, entryWhen, migrateBoard, newIdea, planIdea, reduceBoard } from './board';
import { summarize } from './budget';
import { createTrip, duplicateTrip, emptyData } from './factory';
import { buildItinerary } from './itinerary';
import type { Trip } from './types';
import { parseAtlasData } from './validate';

function venture() {
  return createTrip({
    name: 'Dinner', destination: 'The park', region: '', currency: 'USD',
    adults: 2, children: 0, budgetTotal: null, flexibility: '',
    dateOptions: [{ label: '', start: '2030-06-15', end: '2030-06-15', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
  });
}

function roundTrip(trip: Trip) {
  const raw = JSON.parse(JSON.stringify({ ...emptyData(), trips: [trip] }));
  return parseAtlasData(raw, 'Board test').trips[0];
}

describe('Plan Board', () => {
  it('keeps legacy flights and transport private through migration and duplication', () => {
    for (const category of ['flights', 'transport'] as const) {
      const saved = migrateBoard({ ...venture(), candidates: [newIdea('Personal route', category)] });
      for (const trip of [roundTrip(saved), roundTrip(duplicateTrip(saved))]) {
        const [entry] = boardEntries(trip);
        expect(reduceBoard(trip, { type: 'vote', id: entry.id, optionId: entry.options[0].id })).toBe(trip);
        expect(reduceBoard(trip, { type: 'add', id: entry.id, option: newIdea('Test', category) })).toBe(trip);
      }
    }
  });

  it('BOARD-06 keeps when something happens: a part of the day, or an exact time that belongs to the choice', () => {
    let trip = reduceBoard(venture(), createDecision('food', 0, '', 'Dinner', true, undefined, '18:00'));
    trip = reduceBoard(trip, createDecision('activities', 0, '', '', false, undefined, 'morning'));
    trip = roundTrip(trip);
    const [dinner, open] = boardEntries(trip);
    expect([dinner.chosen?.time, dinner.when, entryWhen(dinner), entryWhen(open)]).toEqual(['18:00', undefined, '18:00', 'morning']);
    // Moving to another day keeps the time; choosing a part replaces an exact one; the Whole Venture has none.
    const move = (day: number | null, when?: string | null) => entryWhen(boardEntries(trip = roundTrip(reduceBoard(trip, { type: 'move', id: dinner.id, day, when })))[0]);
    expect([move(1), move(1, 'afternoon'), move(1), move(1, null), move(1, 'evening'), move(null), move(1)])
      .toEqual(['18:00', 'afternoon', 'afternoon', null, 'evening', null, null]);
    expect(() => roundTrip({ ...trip, decisions: trip.decisions!.map((d) => ({ ...d, when: 'noonish' })) })).toThrow('Invalid Plan Board');
  });

  it('BOARD-02 an idea from the Crew joins the plan under its own ID, with its day, time and link', () => {
    const idea = { id: 'i1', day: 0, when: '09:30', name: 'Kayak', url: 'https://example.test/kayak' };
    const trip = roundTrip(reduceBoard(venture(), planIdea(idea)));
    expect(trip.candidates[0]).toMatchObject({ id: 'i1', name: 'Kayak', day: 0, time: '09:30', url: idea.url, status: 'selected' });
    expect(reduceBoard(trip, planIdea(idea))).toBe(trip);
  });

  it('BOARD-06 keeps the kind of place through saving and duplicating, and refuses an unknown one', () => {
    const action = createDecision('food', 0, '', 'Dinner', true);
    const board = reduceBoard(venture(), action);
    const [entry] = boardEntries(board);
    const home = reduceBoard(board, { type: 'edit', id: entry.id, optionId: entry.options[0].id,
      changes: { location: '12 Sample Street', placeKind: 'home' } });
    for (const trip of [roundTrip(home), roundTrip(duplicateTrip(home))]) expect(trip.candidates[0].placeKind).toBe('home');
    expect(roundTrip(board).candidates[0].placeKind).toBeUndefined();
    const broken = { ...home, candidates: [{ ...home.candidates[0], placeKind: 'secret' as never }] };
    expect(() => roundTrip(broken)).toThrow('Invalid Plan Board');
  });

  it('BOARD-01 accepts a name alone and builds one day without a poll or travel requirements', () => {
    const original = venture();
    const action = createDecision('activities', 0, '', '  Sunset hike ', true);
    const trip = reduceBoard(original, action);
    expect(original.candidates).toEqual([]);
    expect(reduceBoard(trip, action)).toBe(trip);
    const [entry] = boardEntries(trip);
    expect(entry.mode).toBe('direct');
    expect(entry.chosen?.name).toBe('Sunset hike');
    expect(entry.chosen?.booked).toBeFalsy();
    const optionId = entry.options[0].id;
    expect(reduceBoard(trip, { type: 'vote', id: entry.id, optionId })).toBe(trip);
    expect(reduceBoard(trip, { type: 'add', id: entry.id, option: newIdea('Walk', 'activities') })).toBe(trip);
    expect(buildItinerary(trip)?.days).toHaveLength(1);
    expect(buildItinerary(trip)?.days[0].items).toEqual([entry.chosen]);
    expect(summarize(trip).warnings).toEqual([]);
    expect(reduceBoard(trip, createDecision('food', 0, 'Dinner?', '  ', true))).toBe(trip);
  });

  it('BOARD-04 supports multiple votes without locking, changing dates, or disturbing a direct answer', () => {
    const direct = reduceBoard(venture(), createDecision('activities', 0, '', 'Walk', true));
    let trip = reduceBoard(direct, createDecision('activities', 0, 'After supper?', 'Jazz', false));
    const { id, options: [first] } = boardEntries(trip)[1];
    const second = newIdea('Bowling', 'activities');
    trip = reduceBoard(trip, { type: 'add', id, option: second });
    for (const optionId of [first.id, second.id]) trip = reduceBoard(trip, { type: 'vote', id, optionId });
    expect(boardEntries(trip)[1].options.map(c => c.plannerVote)).toEqual([true, true]);
    expect(boardEntries(trip)[1].chosen).toBeUndefined();
    expect(trip.chosenDateId).toBe(direct.chosenDateId);
    expect(trip.travelers).toEqual(direct.travelers);
    expect(reduceBoard(trip, { type: 'lock', id, optionId: direct.candidates[0].id })).toBe(trip);
    expect(buildItinerary(trip)?.days[0].items.map(c => c.name)).toEqual(['Walk']);
    trip = reduceBoard(trip, { type: 'vote', id, optionId: first.id });
    expect(boardEntries(trip)[1].options.map(c => c.plannerVote)).toEqual([false, true]);
  });

  it('BOARD-05 replaces a lock in place and keeps the old vote and booking with the right idea', () => {
    let trip = reduceBoard(venture(), createDecision('food', 0, '', '', false));
    const [{ id, options }] = boardEntries(trip);
    expect(options).toHaveLength(0);
    const a = { ...newIdea('Pizza', 'food'), price: 55 };
    const b = { ...newIdea('Pasta', 'food'), price: 32 };
    for (const option of [a, b]) trip = reduceBoard(trip, { type: 'add', id, option });
    expect(summarize(trip).committed).toBe(0);
    trip = reduceBoard(trip, { type: 'lock', id, optionId: a.id });
    trip = reduceBoard(trip, { type: 'edit', id, optionId: a.id, changes: { booked: true, time: '18:00' } });
    trip = reduceBoard(trip, { type: 'vote', id, optionId: a.id });
    expect(summarize(trip).committed).toBe(55);
    trip = roundTrip(reduceBoard(trip, { type: 'lock', id, optionId: b.id }));
    const [entry] = boardEntries(trip);
    expect(entry.options.map(c => c.id)).toEqual([b.id, a.id]);
    expect(entry.options[1]).toMatchObject({ booked: true, time: '18:00', status: 'considering', plannerVote: true });
    expect(entry.chosen?.booked).toBeFalsy();
    expect(summarize(trip).committed).toBe(32);
    expect(buildItinerary(trip)?.days[0].items.map(c => c.name)).toEqual(['Pasta']);
    expect(reduceBoard(trip, { type: 'removeIdea', id, optionId: b.id })).toBe(trip);
  });

  it('carries a question and its ideas together when moving, duplicating or removing it', () => {
    let trip = reduceBoard(venture(), createDecision('food', null, 'Where?', 'Pizza', false));
    const [{ id, options: [a] }] = boardEntries(trip);
    trip = reduceBoard(trip, { type: 'vote', id, optionId: a.id });
    trip = reduceBoard(trip, { type: 'move', id, day: 0 });
    const copy = roundTrip(duplicateTrip(trip));
    const [entry] = boardEntries(copy);
    expect(entry.id).not.toBe(id);
    expect(entry.day).toBe(0);
    expect(entry.options[0]).toMatchObject({ day: 0, decisionId: entry.id, plannerVote: false });
    expect(entry.options[0].id).not.toBe(a.id);
    expect(trip.candidates[0].plannerVote).toBe(true);
    const removed = reduceBoard(copy, { type: 'remove', id: entry.id });
    expect(removed.candidates).toEqual([]);
    expect(boardEntries(removed)).toEqual([]);
  });

  it('keeps independent pre-board choices, notes, dates and archived ideas across repeated loads', () => {
    const trip = venture();
    trip.candidates = ['Lunch', 'Dinner', 'Picnic'].map((name, i) => ({
      ...newIdea(name, 'food'), day: 0, price: 20, notes: 'Terrace', status: i === 2 ? 'rejected' : 'selected',
    }));
    const migrated = roundTrip(trip);
    expect(roundTrip(migrated)).toEqual(migrated);
    expect(migrateBoard(migrated)).toBe(migrated);
    expect(migrated.updatedAt).toBe(trip.updatedAt);
    expect(boardEntries(migrated).map(e => e.chosen?.name)).toEqual(['Lunch', 'Dinner', undefined]);
    expect(migrated.candidates.map(c => c.id)).toEqual(trip.candidates.map(c => c.id));
    expect(migrated.candidates[2]).toMatchObject({ status: 'rejected', day: 0, notes: 'Terrace' });
    expect(summarize(migrated)).toEqual(summarize(trip));
  });

  it('rejects corrupt imports with orphaned ideas, conflicting days or two locks', () => {
    const trip = reduceBoard(venture(), createDecision('food', 0, '', 'Pasta', false));
    const [first] = trip.candidates;
    const bad = (idea: typeof first) => () => roundTrip({ ...trip, candidates: [idea] });
    expect(bad({ ...first, decisionId: 'unknown' })).toThrow(/Invalid Plan Board/);
    expect(bad({ ...first, day: 1 })).toThrow(/Invalid Plan Board/);
    expect(bad({ ...first, category: 'other' })).toThrow(/Invalid Plan Board/);
    const chosen = { ...first, status: 'selected' as const };
    expect(() => roundTrip({ ...trip, candidates: [chosen, { ...chosen, id: 'other' }] })).toThrow(/Invalid Plan Board/);
  });

  it('preserves an explicitly scheduled long trip across the legacy availability migration', () => {
    const trip = venture();
    trip.dateOptions[0].end = '2030-07-15';
    trip.dateOptions[0].fixedDates = true;
    const loaded = roundTrip(reduceBoard(trip, createDecision('food', 30, '', 'Farewell lunch', true)));
    expect(loaded.chosenDateId).toBe(trip.chosenDateId);
    expect(buildItinerary(loaded)?.days[30].items[0].name).toBe('Farewell lunch');
  });

  it('starts a stay in Whole Venture and counts a multi-night total just once', () => {
    const base = venture();
    base.dateOptions[0].end = '2030-06-17';
    const trip = reduceBoard(base, createDecision('lodging', 1, '', 'Cabin', true));
    const [{ id, options: [c] }] = boardEntries(trip);
    expect(c.day).toBeNull();
    const stay = reduceBoard(trip, { type: 'edit', id, optionId: c.id, changes: { price: 300, units: 2 } });
    expect(summarize(stay).committed).toBe(300);
    expect(buildItinerary(stay)?.days.map(d => d.lodging?.name)).toEqual(['Cabin', 'Cabin', undefined]);
  });
});

describe('Different kinds of Ventures', () => {
  it('keeps a cabin within driving distance free of automatic transfers unless flights are added', () => {
    const v = venture();
    v.dateOptions[0].end = '2030-06-17';
    const stay = reduceBoard(v, createDecision('lodging', null, '', 'Cabin', true));
    expect(buildItinerary(stay)?.legs).toEqual([]);
    expect(summarize(stay).warnings.join(' ')).not.toMatch(/airport|transport|flight/i);
    const flying = reduceBoard(stay, createDecision('flights', 0, '', 'Morning flight', true));
    expect(buildItinerary(flying)?.legs.map(leg => leg.kind)).toEqual(['arrive', 'depart']);
    expect(summarize(flying).warnings.join(' ')).toContain('airport');
  });

  it('persists potluck contributions independently and rejects invalid Food prompts', () => {
    const a = reduceBoard(venture(), createDecision('food', 0, '', 'Chips', true, 'potluck'));
    const b = roundTrip(reduceBoard(a, createDecision('food', 0, '', 'Salsa', true, 'potluck')));
    expect(boardEntries(b).map(e => e.chosen?.name)).toEqual(['Chips', 'Salsa']);
    expect(boardEntries(b).map(e => e.foodStyle)).toEqual(['potluck', 'potluck']);
    expect(boardEntries(b).map(e => e.title)).toEqual(['Who’s bringing what?', 'Who’s bringing what?']);
    expect(() => roundTrip({ ...b, decisions: b.decisions?.map(d => ({ ...d, foodStyle: 'wrong' as 'potluck' })) })).toThrow(/Invalid Plan Board/);
  });
});

describe('board schedule', () => {
  it('keeps decisions beyond a shortened trip visible and groups whole-Venture notes', () => {
    const trip = reduceBoard(venture(), createDecision('activities', 2, '', 'Walk', true));
    const all = reduceBoard(trip, createDecision('food', null, '', 'Picnic', true));
    const result = boardSchedule(all);
    expect(result).toMatchObject({ dayCount: 1, oneDay: true, showWhole: true, canAddDay: false });
    expect(result.sections.get(null)?.[0].chosen?.name).toBe('Picnic');
    expect(result.overflow[0].chosen?.name).toBe('Walk');
  });

  it('retains relative days for notes and caps an undated board at 92 days', () => {
    const trip = { ...venture(), chosenDateId: null, dayNotes: { '3': 'Departure' } };
    expect(boardSchedule(trip)).toMatchObject({ dayCount: 4, oneDay: false, canAddDay: true });
    expect(boardSchedule(trip, 120)).toMatchObject({ dayCount: 92, canAddDay: false });
  });
});
