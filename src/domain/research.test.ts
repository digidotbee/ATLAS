import { describe, expect, it } from 'vitest';
import { createTrip, defaultProfile } from './factory';
import { FOLLOW_UP_QUESTIONS } from './questions';
import { buildAssumptionsPrompt, buildResearchPrompt, buildWindowFarePrompt } from './research';
import type { Trip } from './types';

// A Venture saved before the kids question was removed still carries its answer.
function savedTrip(): Trip {
  const t = createTrip({
    name: 'Cabin weekend',
    destination: 'Big Bear, California',
    region: '',
    currency: 'USD',
    budgetTotal: null,
    adults: 2,
    children: 2,
    flexibility: '',
    dateOptions: [{ label: 'Weekend', start: '2027-01-15', end: '2027-01-17', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
  });
  return {
    ...t,
    answers: { purpose: 'A slow snowy weekend', kids: 'Maya is 7 and cannot swim yet' },
  };
}

describe('Shape it questions', () => {
  it('no longer asks what will make it great for the kids', () => {
    expect(FOLLOW_UP_QUESTIONS.map((q) => q.id)).not.toContain('kids');
    expect(FOLLOW_UP_QUESTIONS.some((q) => /kids/i.test(q.question))).toBe(false);
  });

  it('leaves a previously saved kids answer out of both research prompts', () => {
    const t = savedTrip();
    const profile = defaultProfile();
    for (const prompt of [buildResearchPrompt(t, profile, 'all'), buildAssumptionsPrompt(t, profile)]) {
      expect(prompt).not.toContain('Maya is 7');
      expect(prompt).not.toContain('What will make it great for the kids?');
      expect(prompt).toContain('A slow snowy weekend');
    }
  });
});

describe('Children in research prompts', () => {
  it('uses a revised planning figure without reusing an earlier household breakdown', () => {
    const t = { ...savedTrip(), planningHeadcount: 7 };
    const profile = defaultProfile();
    const window = { departureDate: '2027-01-15', destinationDepartureDate: '2027-01-17', returnDate: '2027-01-17' };
    for (const prompt of [buildResearchPrompt(t, profile, 'all'), buildAssumptionsPrompt(t, profile), buildWindowFarePrompt(t, profile, window)]) {
      expect(prompt).toContain('7 people');
      expect(prompt).not.toContain('2 adults, 2 children');
    }
  });

  it('include how many children are coming but never their ages', () => {
    const base = savedTrip();
    const t: Trip = { ...base, travelers: { ...base.travelers, childAges: '7, 10' } as Trip['travelers'] };
    const profile = defaultProfile();
    const window = { departureDate: '2027-01-15', destinationDepartureDate: '2027-01-17', returnDate: '2027-01-17' };
    for (const prompt of [
      buildResearchPrompt(t, profile, 'all'),
      buildAssumptionsPrompt(t, profile),
      buildWindowFarePrompt(t, profile, window),
    ]) {
      expect(prompt).toContain('2 adults, 2 children');
      expect(prompt).not.toContain('7, 10');
      expect(prompt).not.toMatch(/\bages?\b/i);
    }
  });
});
