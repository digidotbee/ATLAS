import { blankCandidate, newId } from './factory';
import { isClock } from './dayParts';
import type { Candidate, Category, FoodStyle, PlanDecision, Trip } from './types';

export const prompts = {
  activities: { label: 'Activity', question: 'What activities should we do?', example: 'A walk in the park' },
  food: { label: 'Food', question: 'What’s the plan for food?', example: 'A picnic in the park' },
  lodging: { label: 'Stay', question: 'Where should we stay?', example: 'Stay with friends' },
  flights: { label: 'Flights', question: 'Which flights should we take?', example: 'A nonstop morning flight' },
  transport: { label: 'Transport', question: 'How should we get around?', example: 'Take the train' },
  other: { label: 'Other', question: 'What other adventures shall we have?', example: 'Bring a board game' },
};
export type BoardKind = keyof typeof prompts;

export const foodStyles = {
  potluck: { label: 'Potluck', question: 'Who’s bringing what?', example: 'I’ll bring a fruit salad' },
  together: { label: 'Cook together', question: 'What should we make?', example: 'Build-your-own tacos' },
  order: { label: 'Order in', question: 'What should we order?', example: 'Pizza for everyone' },
  out: { label: 'Eat out', question: 'Where should we eat?', example: 'The neighborhood café' },
} satisfies Record<FoodStyle, typeof prompts.food>;

// Only questions created explicitly on this board can collect travel ideas.
// Old itinerary records and the Planner's leg details never become Crew questions.
export function isPrivateTravel(d: PlanDecision) {
  return (d.category === 'flights' || d.category === 'transport') && d.boardQuestion !== true;
}

export interface BoardEntry extends PlanDecision {
  options: Candidate[];
  chosen?: Candidate;
}

/**
 * Legacy items are independent. Grouping them by category could silently replace
 * two selected dinners with one. Deterministic IDs also keep repeat imports stable.
 */
export function migrateBoard(trip: Trip): Trip {
  if (!trip.candidates.some(c => !c.decisionId)) return trip;
  const decisions = [...(trip.decisions ?? [])];
  const candidates = trip.candidates.map(c => {
    if (c.decisionId) return c;
    const decisionId = 'saved-' + c.id;
    decisions.push({
      id: decisionId, category: c.category, day: c.day ?? null, title: c.name,
      mode: c.status === 'selected' ? 'direct' : 'question',
    });
    return { ...c, decisionId };
  });
  return { ...trip, decisions, candidates };
}

/** Candidate.status is the one source of truth for the board, print and budget. */
export function boardEntries(trip: Trip): BoardEntry[] {
  const { decisions = [], candidates } = migrateBoard(trip);
  const groups = new Map<string, Candidate[]>();
  for (const c of candidates) {
    const group = groups.get(c.decisionId!) ?? [];
    if (c.status === 'selected') group.unshift(c);
    else group.push(c);
    groups.set(c.decisionId!, group);
  }
  return decisions.map(d => {
    const options = groups.get(d.id) ?? [];
    return { ...d, options, chosen: options.find(o => o.status === 'selected') };
  });
}

/** When an entry happens on its day (BOARD-06): the chosen idea's own time, else what the entry says. */
export const entryWhen = (entry: PlanDecision & { chosen?: Candidate }): string | null =>
  entry.day === null ? null : entry.chosen?.time || entry.when || null;

/** Whether any idea still in play is at someone's home, so **Who** offers each person's approval. */
export const hasHome = (trip: Trip) =>
  trip.candidates.some((c) => c.placeKind === 'home' && c.status !== 'rejected' && !!c.location.trim());

export type BoardAction =
  | { type: 'create'; decision: PlanDecision; option?: Candidate }
  | { type: 'add'; id: string; option: Candidate }
  | { type: 'move'; id: string; day: number | null; when?: string | null }
  | { type: 'remove'; id: string }
  | { type: 'rename'; id: string; title: string }
  | { type: 'vote' | 'lock' | 'restore' | 'removeIdea'; id: string; optionId: string }
  | { type: 'edit'; id: string; optionId: string; changes: Partial<Pick<Candidate,
      'name' | 'notes' | 'location' | 'placeKind' | 'url' | 'time' | 'price' | 'basis' | 'units' | 'priceStatus' | 'booked' | 'base'>> };

/** Allocate IDs before updating the store. React may replay the reducer. */
export function newIdea(name: string, category: Category): Candidate {
  return { ...blankCandidate(category), name: name.trim(), basis: 'total' };
}

export function createDecision(category: BoardKind, day: number | null, title: string, answer: string, direct: boolean, style?: FoodStyle, when?: string | null): BoardAction {
  const foodStyle = category === 'food' ? style : undefined;
  const option = answer.trim() ? newIdea(answer, category) : undefined;
  const placed = category === 'lodging' || day === null ? null : when;
  // An exact time for something decided is that choice's own, where Edit details changes it.
  if (option && direct && isClock(placed)) option.time = placed;
  return {
    type: 'create',
    decision: { id: newId(), category,
      ...(!direct && (category === 'flights' || category === 'transport') ? { boardQuestion: true as const } : {}),
      ...(foodStyle ? { foodStyle } : {}),
      title: title.trim() || (foodStyle ? foodStyles[foodStyle] : prompts[category]).question,
      ...(placed && !option?.time ? { when: placed } : {}),
      mode: direct ? 'direct' : 'question', day: category === 'lodging' ? null : day },
    option,
  };
}

/**
 * **Add to the plan** (BOARD-02): someone's idea becomes something decided. It keeps the idea's ID, which is
 * how the database knows the idea was added.
 */
export function planIdea(idea: { id: string; day: number | null; when: string | null; name: string; url: string | null }): BoardAction {
  const action = createDecision('other', idea.day, idea.name, idea.name, true, undefined, idea.when);
  return action.type === 'create' && action.option
    ? { ...action, option: { ...action.option, id: idea.id, url: idea.url ?? '' } } : action;
}

function attach(decision: PlanDecision, option: Candidate): Candidate {
  return { ...option, name: option.name.trim(), decisionId: decision.id, day: decision.day, category: decision.category,
    status: decision.mode === 'direct' ? 'selected' : 'considering' };
}

export function reduceBoard(source: Trip, action: BoardAction): Trip {
  const trip = migrateBoard(source);
  const { candidates, decisions = [] } = trip;
  if (action.type === 'create') {
    const { decision, option } = action;
    if (!decision.id || decisions.some(d => d.id === decision.id) || !decision.title.trim()) return source;
    if (decision.day !== null && (!Number.isSafeInteger(decision.day) || decision.day < 0)) return source;
    if (decision.mode === 'direct' && !option?.name.trim()) return source;
    if (option && (!option.name.trim() || candidates.some(c => c.id === option.id))) return source;
    return { ...trip, decisions: [...decisions, decision],
      candidates: option ? [...candidates, attach(decision, option)] : candidates };
  }
  const d = decisions.find(item => item.id === action.id);
  if (!d) return source;
  const changeDecision = (patch: Partial<PlanDecision>) => decisions.map(item => item.id === d.id ? { ...item, ...patch } : item);
  switch (action.type) {
    case 'add':
      if (isPrivateTravel(d) || d.mode !== 'question' || !action.option.name.trim() || candidates.some(c => c.id === action.option.id)) return source;
      return { ...trip, candidates: [...candidates, attach(d, action.option)] };
    case 'move':
      if (action.day !== null && (!Number.isSafeInteger(action.day) || action.day < 0)) return source;
      {
        const next = action.day === null ? null : action.when;
        // Without a new time, the entry keeps the one it has. A new one replaces the chosen idea's own.
        return { ...trip,
          decisions: decisions.map(({ when, ...item }) => item.id !== d.id ? { ...item, ...(when ? { when } : {}) }
            : { ...item, day: action.day, ...((next === undefined ? when : next) ? { when: next === undefined ? when : next! } : {}) }),
          candidates: candidates.map(c => c.decisionId !== d.id ? c
            : { ...c, day: action.day, ...(action.when !== undefined && c.status === 'selected' ? { time: '' } : {}) }) };
      }
    case 'rename':
      return action.title.trim() ? { ...trip, decisions: changeDecision({ title: action.title.trim() }) } : source;
    case 'remove':
      return { ...trip, decisions: decisions.filter(item => item.id !== d.id), candidates: candidates.filter(c => c.decisionId !== d.id) };
  }
  const option = candidates.find(c => c.id === action.optionId && c.decisionId === d.id);
  if (!option) return source;
  const patch = (values: Partial<Candidate>) =>
    ({ ...trip, candidates: candidates.map(c => c === option ? { ...c, ...values } : c) });
  if (action.type === 'edit') {
    if (action.changes.name !== undefined && !action.changes.name.trim()) return source;
    return patch(action.changes);
  }
  if (d.mode !== 'question') return source;
  if (action.type === 'vote' && isPrivateTravel(d)) return source;
  if (action.type === 'restore') return option.status === 'rejected' ? patch({ status: 'considering' }) : source;
  if (action.type === 'removeIdea') {
    if (option.status === 'selected') return source;
    return { ...trip, candidates: candidates.filter(c => c !== option) };
  }
  if (option.status === 'rejected') return source;
  if (action.type === 'vote') return patch({ plannerVote: !option.plannerVote });
  // An explicit lock switches only this decision. Keep all other votes and bookings.
  return { ...trip, candidates: candidates.map(c => {
    if (c === option) return { ...c, status: 'selected' };
    if (c.decisionId === d.id && c.status === 'selected') return { ...c, status: 'considering' };
    return c;
  }) };
}
