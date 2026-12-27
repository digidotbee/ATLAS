import { describe, expect, it } from 'vitest';
import { IFNOCAN_PATH, NOCAN_PATH } from './wordmark';

/** The highest and lowest point of each closed shape in an outline of absolute M, L, H, V, Q and C. */
function shapes(path: string) {
  return path.split('Z').filter(Boolean).map((shape) => {
    const ys = [...shape.matchAll(/([MLHVQC])([^A-Z]*)/g)].flatMap(([, command, rest]) => {
      const numbers = (rest.match(/-?\d+/g) ?? []).map(Number);
      return command === 'H' ? [] : command === 'V' ? numbers : numbers.filter((_, i) => i % 2 === 1);
    });
    return { top: Math.min(...ys), foot: Math.max(...ys) };
  });
}

describe('the masthead saying', () => {
  it.each([['ifnocan', IFNOCAN_PATH, 7], ['nocan', NOCAN_PATH, 5]])('stands every letter of %s on one line', (_, path, letters) => {
    const standing = shapes(path).filter((shape) => shape.foot === 66);
    expect(standing).toHaveLength(letters);
    for (const { top } of standing) expect(top === -752 || Math.abs(top + 518) <= 1).toBe(true);
    expect(Math.max(...shapes(path).map((shape) => shape.foot))).toBe(66);
  });
});
