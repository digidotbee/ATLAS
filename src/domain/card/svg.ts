import tokens from '../../wildstrom/tokens.json';
import { LIT_WAVE_PATHS } from '../litWaves';
import type { CardFields, CardTheme } from './fields';
import { ellipsize } from './typography';
import {
  BAND_HEIGHT, BAND_TOP, CARD_HEIGHT, CARD_WIDTH, CHIP_GAP, CHIP_HEIGHT, CHIP_PAD,
  CHIP_SIZE, DEADLINE_LINE, DEADLINE_SIZE, INSET, LOCKED_SIZE, LOCK_GAP, LOCK_SIZE, PREVIEW_BAND_HEIGHT,
  PREVIEW_BAND_TOP, TITLE_TOP, cardLayout, chipWidth, previewTitleLayout,
} from './layout';

type Palette = Record<string, string>;

function palette(theme: CardTheme): Palette {
  return { ...(tokens.shared as Palette), ...(tokens[theme] as Palette) };
}

const WAVE_TOKENS: Record<CardTheme, string[]> = {
  storm: ['--landscape-ridge-back-2', '--landscape-ridge-top-2', '--landscape-ridge-middle-2', '--landscape-ridge-front-3', '--landscape-ridge-front-5'],
  daylight: ['--landscape-ridge-back-2', '--landscape-ridge-back-4', '--landscape-ridge-back-1', '--landscape-ridge-top-1', '--landscape-ridge-front-1'],
};

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The lit waves' light and crest masks, lit from `lightX` (design system §9). */
function waveDefs(p: Palette, id: string, lightX: number): string {
  const light = `<radialGradient id="${id}-light" gradientUnits="userSpaceOnUse" cx="${lightX}" cy="-40" r="768" gradientTransform="matrix(1 0 0 0.55 0 -18)">` +
    ['--landscape-sun-core-1', '--landscape-sun-core-2', '--landscape-sun-core-3', '--landscape-sun-core-4']
      .map((t, i) => `<stop offset="${[0, 0.3, 0.62, 1][i]}" stop-color="${p[t]}" stop-opacity="${[0.95, 0.6, 0.2, 0][i]}"/>`).join('') +
    '</radialGradient>';
  const bloom = `<radialGradient id="${id}-bloom" gradientUnits="userSpaceOnUse" cx="${lightX}" cy="154" r="360" gradientTransform="matrix(1 0 0 0.183 0 125.8)">` +
    [0.3, 0.1, 0].map((o, i) => `<stop offset="${[0, 0.6, 1][i]}" stop-color="${p['--landscape-sun-bloom-1']}" stop-opacity="${o}"/>`).join('') +
    '</radialGradient>';
  const masks = LIT_WAVE_PATHS.map((w, i) => `<mask id="${id}-m${i}" maskUnits="userSpaceOnUse" x="0" y="-100" width="2880" height="420">` +
    `<path d="${w.fill}" fill="#3a3a3a"/><path d="${w.crest}" fill="none" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke"/></mask>`).join('');
  return light + bloom + masks;
}

/** The five lit waves in a band from `top`, `height` tall, across the picture. */
function waveBand(p: Palette, theme: CardTheme, id: string, top: number, height: number, lightX: number): string {
  const out = [`<g clip-path="url(#${id}-band)"><g transform="translate(0 ${top}) scale(${CARD_WIDTH / 1440} ${height / 320})">`];
  LIT_WAVE_PATHS.forEach((w, i) => {
    out.push(`<path d="${w.fill}" fill="${p[WAVE_TOKENS[theme][i]]}"/>`);
    out.push(`<rect x="0" y="-100" width="1440" height="420" fill="url(#${id}-light)" mask="url(#${id}-m${i})"/>`);
  });
  out.push(`<ellipse cx="${lightX}" cy="154" rx="360" ry="66" fill="url(#${id}-bloom)"/>`);
  out.push('</g></g>');
  return out.join('');
}

/** Lucide's lock (design system §7), for the SVG card. */
const LOCK_PATH = '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';

const SERIF = "Fraunces, Georgia, 'Times New Roman', serif";
const SANS = "'DM Sans', 'Helvetica Neue', Arial, sans-serif";

/**
 * The card as an SVG document. `id` keeps gradient and mask names unique when several cards share
 * a page. The glow is a blurred copy of the text at low opacity, the image's text-shadow.
 */
export function ventureCardSvg(f: CardFields, id = 'vc'): string {
  const p = palette(f.theme);
  const storm = f.theme === 'storm';
  const L = cardLayout(f);
  const ink = p['--ink'];
  const soft = p['--ink-soft'];
  const dateInk = storm ? p['--flare'] : p['--accent'];
  const accent = p['--accent'];
  const surface = storm ? p['--surface-100'] : p['--surface-200'];
  const glow = p['--landscape-sun-core-1'];
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">`);
  out.push('<defs>');
  out.push(`<filter id="${id}-glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>`);
  out.push(waveDefs(p, id, 480));
  out.push(`<clipPath id="${id}-band"><rect x="0" y="${BAND_TOP}" width="${CARD_WIDTH}" height="${BAND_HEIGHT}"/></clipPath>`);
  out.push('</defs>');
  out.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${surface}"/>`);

  // Header: a small wordmark (Dot, December 18: like a chat app’s site label), and who it’s from.
  out.push(`<text x="${INSET}" y="82" font-family="${SERIF}" font-weight="400" font-size="22" letter-spacing="3.6" fill="${ink}">ORI<tspan fill="${accent}">V</tspan>OIR</text>`);
  if (f.planner.trim()) {
    const label = ellipsize(`FROM ${f.planner.trim().split(/\s+/)[0].toUpperCase()}`, 21, 520, 'sans');
    out.push(`<text x="${CARD_WIDTH - INSET}" y="82" text-anchor="end" font-family="${SANS}" font-weight="700" font-size="21" letter-spacing="3.6" fill="${soft}">${esc(label)}</text>`);
  }

  // Title, with its glow.
  const titleText = L.titleLines
    .map((line, i) => `<tspan x="${INSET}" y="${Math.round(TITLE_TOP + L.titleSize * 0.92 + i * L.titleSize * 1.15)}">${esc(line)}</tspan>`)
    .join('');
  const titleEl = (extra: string) => `<text font-family="${SERIF}" font-weight="300" font-size="${L.titleSize}" ${extra}>${titleText}</text>`;
  out.push(`<g filter="url(#${id}-glow)" opacity="${storm ? 0.32 : 0.16}">${titleEl(`fill="${glow}"`)}</g>`);
  out.push(titleEl(`fill="${ink}"`));

  // Dates: chips for proposed dates, one line for fixed or locked ones.
  if (L.datesLine) {
    const y = Math.round(L.datesTop + LOCKED_SIZE * 0.95);
    const datesX = INSET + (f.locked ? LOCK_SIZE + LOCK_GAP : 0);
    const dates = (fill: string) => `<text x="${datesX}" y="${y}" font-family="${SANS}" font-weight="500" font-size="${LOCKED_SIZE}" fill="${fill}">${esc(L.datesLine!)}</text>`;
    if (storm) out.push(`<g filter="url(#${id}-glow)" opacity="0.3">${dates(glow)}</g>`);
    out.push(dates(dateInk));
    if (f.locked) {
      // Its drawing starts 3 units in and its middle sits on the middle of the capitals.
      const scale = LOCK_SIZE / 24;
      out.push(`<g transform="translate(${INSET - 2 * scale} ${Math.round(y - LOCKED_SIZE * 0.35 - 12 * scale)}) scale(${scale.toFixed(3)})" fill="none" stroke="${dateInk}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LOCK_PATH}</g>`);
    }
  }
  let x = INSET;
  for (const chip of L.chips) {
    const w = chipWidth(chip);
    out.push(`<rect x="${x + 1}" y="${L.datesTop + 1}" width="${w - 2}" height="${CHIP_HEIGHT - 2}" rx="${CHIP_HEIGHT / 2}" fill="none" stroke="${dateInk}" stroke-width="2"/>`);
    out.push(`<text x="${x + CHIP_PAD}" y="${Math.round(L.datesTop + CHIP_HEIGHT / 2 + CHIP_SIZE * 0.35)}" font-family="${SANS}" font-weight="500" font-size="${CHIP_SIZE.toFixed(1)}" fill="${dateInk}">${esc(chip)}</text>`);
    x += w + CHIP_GAP;
  }

  // The deadline, after a dot.
  if (L.deadlineLines.length) {
    out.push(`<circle cx="${INSET + 8}" cy="${L.deadlineTop + DEADLINE_LINE / 2 - 1}" r="8" fill="${accent}"/>`);
    L.deadlineLines.forEach((line, i) => {
      out.push(`<text x="${INSET + 30}" y="${Math.round(L.deadlineTop + DEADLINE_LINE / 2 + DEADLINE_SIZE * 0.35 + i * DEADLINE_LINE)}" font-family="${SANS}" font-weight="700" font-size="${DEADLINE_SIZE}" fill="${ink}">${esc(line)}</text>`);
    });
  }

  // The lit waves in their own band, lit from under the text.
  out.push(waveBand(p, f.theme, id, BAND_TOP, BAND_HEIGHT, 480));
  out.push('</svg>');
  return out.join('');
}

/**
 * The link-preview picture (PRD v0.54, CREW-07): only the title, large, over the lit waves. Small
 * words shrink with the picture in a chat bubble, so the dates and the deadline go in the chat's own
 * line under it instead (`previewLine`). The Plan Board cover keeps the full card.
 */
export function previewCardSvg(f: CardFields, id = 'pv'): string {
  const p = palette(f.theme);
  const storm = f.theme === 'storm';
  const T = previewTitleLayout(f);
  const surface = storm ? p['--surface-100'] : p['--surface-200'];
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">`);
  out.push('<defs>');
  out.push(`<filter id="${id}-glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="12"/></filter>`);
  out.push(waveDefs(p, id, CARD_WIDTH / 2));
  out.push(`<clipPath id="${id}-band"><rect x="0" y="${PREVIEW_BAND_TOP}" width="${CARD_WIDTH}" height="${PREVIEW_BAND_HEIGHT}"/></clipPath>`);
  out.push('</defs>');
  out.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${surface}"/>`);
  const tspans = T.lines
    .map((line, i) => `<tspan x="${CARD_WIDTH / 2}" y="${Math.round(T.top + T.size * 0.88 + i * T.size * 1.1)}">${esc(line)}</tspan>`)
    .join('');
  const titleEl = (fill: string) => `<text text-anchor="middle" font-family="${SERIF}" font-weight="300" font-size="${T.size}" fill="${fill}">${tspans}</text>`;
  out.push(`<g filter="url(#${id}-glow)" opacity="${storm ? 0.32 : 0.16}">${titleEl(p['--landscape-sun-core-1'])}</g>`);
  out.push(titleEl(p['--ink']));
  out.push(waveBand(p, f.theme, id, PREVIEW_BAND_TOP, PREVIEW_BAND_HEIGHT, CARD_WIDTH / 2));
  out.push('</svg>');
  return out.join('');
}

/**
 * The waves' darkest aqua (the front wave), offered to chats as the page's theme color so the bar under
 * the preview can match the waves instead of the navy ground (Dot, PRD v0.54). Whether Messages uses it
 * rather than the picture's own main color is unconfirmed until a phone shows it.
 */
export function previewBarColor(theme: CardTheme): string {
  const tokens = WAVE_TOKENS[theme];
  return palette(theme)[tokens[tokens.length - 1]];
}
