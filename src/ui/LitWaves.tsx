import { useId } from 'react';

/**
 * WILDSTROM's lit waves (design system §9): five layered waves with no sun, lit from a point above
 * them, so the crests nearest the light catch it and it fades with distance. Drawn in a 1440 × 320
 * space and stretched to fill its box; size the box to keep or change the proportions. Colors come from tokens through
 * `src/wildstrom/lit-waves.css`; each wave drifts only with `prefers-reduced-motion: no-preference`.
 * Decorative, so hidden from assistive technology.
 */
const WAVES: [baseline: number, amplitude: number, period: number][] = [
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

const PATHS = WAVES.map(([b, a, p]) => wavePath(b, a, p));

export function LitWaves({ className, lightX = 480 }: { className?: string; /** The light's x in the 1440-wide space. */ lightX?: number }) {
  const id = useId().replace(/:/g, '');
  const light = `lw-light-${id}`;
  const bloom = `lw-bloom-${id}`;
  return (
    <svg
      className={`lit-waves${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1440 320"
      preserveAspectRatio="none"
    >
      <defs>
        <radialGradient id={light} gradientUnits="userSpaceOnUse" cx={lightX} cy={-40} r={768} gradientTransform="matrix(1 0 0 0.55 0 -18)">
          <stop offset="0" className="lw-core-1" stopOpacity="0.95" />
          <stop offset="0.3" className="lw-core-2" stopOpacity="0.6" />
          <stop offset="0.62" className="lw-core-3" stopOpacity="0.2" />
          <stop offset="1" className="lw-core-4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={bloom} gradientUnits="userSpaceOnUse" cx={lightX} cy={154} r={360} gradientTransform="matrix(1 0 0 0.183 0 125.8)">
          <stop offset="0" className="lw-bloom" stopOpacity="0.3" />
          <stop offset="0.6" className="lw-bloom" stopOpacity="0.1" />
          <stop offset="1" className="lw-bloom" stopOpacity="0" />
        </radialGradient>
        {PATHS.map((p, i) => (
          <mask key={i} id={`lw-mask-${i}-${id}`} maskUnits="userSpaceOnUse" x="0" y="-100" width="2880" height="420">
            <path className={`lw-drift lw-${i}`} d={p.fill} fill="#3a3a3a" />
            <path className={`lw-drift lw-${i}`} d={p.crest} fill="none" stroke="#fff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </mask>
        ))}
      </defs>
      {PATHS.map((p, i) => (
        <g key={i}>
          <path className={`lw-drift lw-${i} lw-fill-${i}`} d={p.fill} />
          <rect x="0" y="-100" width="1440" height="420" fill={`url(#${light})`} mask={`url(#lw-mask-${i}-${id})`} />
        </g>
      ))}
      <ellipse cx={lightX} cy={154} rx={360} ry={66} fill={`url(#${bloom})`} />
    </svg>
  );
}
