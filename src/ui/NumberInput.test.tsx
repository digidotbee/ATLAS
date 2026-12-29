// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { NumberInput } from './common';

afterEach(cleanup);

/** Like Adults and Usual adults: an empty box counts as one. */
function Adults({ start = 1 }: { start?: number }) {
  const [adults, setAdults] = useState(start);
  return <>
    <NumberInput value={adults} min={1} onChange={(v) => setAdults(Math.max(1, v ?? 1))} aria-label="Adults" />
    <output>{adults}</output>
  </>;
}
const box = () => screen.getByLabelText<HTMLInputElement>('Adults');
const type = (value: string) => fireEvent.change(box(), { target: { value } });

it('lets the default be deleted and a new number typed', () => {
  render(<Adults />);
  type('');
  expect(box().value).toBe('');
  type('3');
  expect(box().value).toBe('3');
  expect(screen.getByRole('status').textContent).toBe('3');
});

it('shows the counted number again once an empty or too-small box is left', () => {
  render(<Adults start={4} />);
  for (const value of ['', '0']) {
    type(value);
    expect(box().value).toBe(value);
    fireEvent.blur(box());
    expect(box().value).toBe('1');
  }
});

it('drops a leading zero once the box is left', () => {
  render(<Adults />);
  type('02');
  fireEvent.blur(box());
  expect(box().value).toBe('2');
});
