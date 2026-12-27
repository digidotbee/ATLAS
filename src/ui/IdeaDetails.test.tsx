// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newIdea } from '../domain/board';
import type { Candidate } from '../domain/types';
import { IdeaDetails } from './IdeaDetails';

afterEach(cleanup);

function open(over: Partial<Candidate> = {}) {
  const onSave = vi.fn<(c: Candidate) => void>();
  render(<IdeaDetails candidate={{ ...newIdea('Dinner', 'food'), ...over }} currency="USD" onSave={onSave} onCancel={() => {}} />);
  return {
    where: (value: string) => fireEvent.change(screen.getByLabelText('Where'), { target: { value } }),
    tap: (name: string) => fireEvent.click(screen.getByRole('button', { name })),
    saved: () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
      return onSave.mock.lastCall![0];
    },
  };
}

describe('BOARD-06: the kind of place', () => {
  it('BOARD-06 asks only once there is a place, and saves nothing until it is answered', () => {
    const form = open();
    expect(screen.queryByRole('group', { name: 'Kind of place' })).toBeNull();
    form.where('12 Sample Street');
    expect(screen.getByRole('group', { name: 'Kind of place' })).toBeTruthy();
    expect(form.saved().placeKind).toBeUndefined();
    form.tap('Someone’s home');
    expect(screen.getByText(/Only people you approve on Who can see it/)).toBeTruthy();
    expect(form.saved().placeKind).toBe('home');
  });

  it('BOARD-06 asks again when a public place changes, and keeps a home a home', () => {
    const form = open({ location: 'The café', placeKind: 'public' });
    form.where('12 Sample Street');
    expect(form.saved().placeKind).toBeUndefined();
    form.tap('Someone’s home');
    form.where('14 Sample Street');
    expect(form.saved().placeKind).toBe('home');
    form.where('');
    expect(form.saved().placeKind).toBeUndefined();
  });
});
