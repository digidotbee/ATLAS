/**
 * The lit waves' geometry (design system §9), shared by the live `LitWaves` component and the
 * Venture card's image (CREW-07), so the card never redraws them. Drawn in a 1440 × 320 space.
 */
export const LIT_WAVES: [baseline: number, amplitude: number, period: number][] = [
  [78, -42, 720],
  [130, 36, 720],
  [180, -32, 1440],
  [228, 28, 1440],
  [272, -20, 1440],
];

/** One wave: a sine of cubic curves, 2880 wide (two periods) so a drift of 1440 loops without a seam. */
export function wavePath(baseline: number, amplitude: number, period: number): { crest: string; fill: string } {
  let d = `M0 ${baseline}`;
  let x = 0;
  let sign = 1;
  while (x < 2880) {
    const y = baseline - sign * amplitude;
    d += ` C${x + period / 6} ${y} ${x + period / 3} ${y} ${x + period / 2} ${baseline}`;
    x += period / 2;
    sign = -sign;
  }
  return { crest: d, fill: `${d} L2880 340 L0 340 Z` };
}

export const LIT_WAVE_PATHS = LIT_WAVES.map(([b, a, p]) => wavePath(b, a, p));
