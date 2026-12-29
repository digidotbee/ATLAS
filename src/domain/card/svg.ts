import tokens from '../../wildstrom/tokens.json';
import { EMBLEM, NAME_PATH, NAME_WIDTH, emblem } from '../../brand/wordmark';
import { LIT_WAVE_PATHS } from '../litWaves';
import type { CardFields } from './fields';
import {
  CARD_HEIGHT, CARD_WIDTH, CHAT_SLIDE_WIDTH, DEADLINE_SIZE, LOCK_EM, LOCK_GAP_EM, TITLE_TRACKING, cardLayout, type SlideUse,
} from './layout';
import { ellipsize, textWidth } from './typography';

/** A picture can't read CSS variables, so its colors come straight from the tokens. */
const p: Record<string, string> = tokens.tokens;

const TITLE_FACE = "'Bebas Neue', 'Arial Narrow', sans-serif";
const MONO_FACE = "'DM Mono', Menlo, Consolas, monospace";
/** The name's size beside the mark: its outline is drawn 1,000 units to the em. */
const NAME_SCALE = 0.031;
/** How far the slide is turned, as if set down by hand. */
const TILT = -1.2;
/** The mount's top and bottom inside the drawing, leaving room for its turn and its lower edge. */
const MOUNT = { top: 32, bottom: 38 };

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Title words in capitals. Bebas Neue has no ʻokina, so the picture draws it with the font's opening
 * quote, the same shape; the title itself, and every description of the slide, keep the real letter.
 */
function titleWords(line: string): string {
  return esc(line.toUpperCase().replace(/ʻ/g, '‘'));
}

/** 0 to 1 per channel, for a filter's tables. */
function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)));
}

/**
 * Two-ink printing: the waves are drawn in grays, a dot screen is laid over them, and the filter
 * pushes every point to one ink or the other, so light grays become big dots and dark ones small.
 */
function printDefs(id: string, lightInk = p['--sky']): string {
  const [dark, light] = [channels(p['--deep']), channels(lightInk)];
  const each = (draw: (channel: number) => string) => ['R', 'G', 'B'].map((c, i) => `<feFunc${c} ${draw(i)}/>`).join('');
  return `<filter id="${id}-ink" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
    `<feComponentTransfer>${each(() => 'type="linear" slope="9" intercept="-4"')}</feComponentTransfer>` +
    `<feComponentTransfer>${each((i) => `type="table" tableValues="${dark[i]} ${light[i]}"`)}</feComponentTransfer></filter>` +
    `<radialGradient id="${id}-dot"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>` +
    `<pattern id="${id}-screen" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(-19)">` +
    `<rect width="11" height="11" fill="#000"/><circle cx="5.5" cy="5.5" r="7.8" fill="url(#${id}-dot)"/></pattern>`;
}

/**
 * The slide's stamped letters (Dot, December 26, 2026, after a 1981 surf magazine's slide cover).
 * `stamp` is a rubber stamp: flat ink with soft, slightly uneven edges, thinner in places, a few worn
 * specks that never break a stroke, and a hairline of light where the stamp pressed the card.
 * `press` is an inkless die: letters sunk in the card, seen only by their shade and light.
 */
function stampDefs(id: string): string {
  const box = 'x="-2%" y="-10%" width="104%" height="122%" color-interpolation-filters="sRGB"';
  const alpha = (row: string) => `type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${row}"`;
  return `<filter id="${id}-stamp" ${box}>` +
    // Uneven edges: rounded corners, then a slight wander.
    '<feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="wander"/>' +
    '<feGaussianBlur in="SourceGraphic" stdDeviation="1.5"/><feComponentTransfer result="round"><feFuncA type="linear" slope="4" intercept="-2.2"/></feComponentTransfer>' +
    '<feDisplacementMap in="round" in2="wander" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="shape"/>' +
    // Uneven ink: broad thin patches, then fine specks.
    '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="11"/>' +
    `<feColorMatrix ${alpha('1.8 0 0 0 0.02')} result="patches"/>` +
    '<feTurbulence type="fractalNoise" baseFrequency="0.2" numOctaves="2" seed="7"/>' +
    `<feColorMatrix ${alpha('8 0 0 0 -2')}/><feComponentTransfer result="specks"><feFuncA type="linear" slope="0.5" intercept="0.5"/></feComponentTransfer>` +
    '<feComposite in="shape" in2="patches" operator="in"/><feComposite in2="specks" operator="in" result="worn"/>' +
    '<feComponentTransfer in="shape" result="base"><feFuncA type="linear" slope="0.7"/></feComponentTransfer>' +
    '<feOffset in="shape" dy="2" result="low"/><feFlood flood-color="#fff"/><feComposite in2="low" operator="in"/><feComposite in2="shape" operator="out" result="lip"/>' +
    '<feMerge><feMergeNode in="lip"/><feMergeNode in="base"/><feMergeNode in="worn"/></feMerge></filter>' +
    `<filter id="${id}-press" ${box}>` +
    '<feOffset in="SourceAlpha" dy="2.6" result="low"/><feGaussianBlur in="low" stdDeviation="0.8" result="soft"/>' +
    '<feFlood flood-color="#000" flood-opacity="0.55"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="soft" operator="out" result="dent"/>' +
    '<feFlood flood-color="#fff"/><feComposite in2="low" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="lip"/>' +
    '<feComponentTransfer in="SourceGraphic" result="floor"><feFuncA type="linear" slope="0.1"/></feComponentTransfer><feMerge><feMergeNode in="lip"/><feMergeNode in="floor"/><feMergeNode in="dent"/></feMerge></filter>';
}

/**
 * MADE WITH ALOHA in plain grotesque capitals, like the maker's line on an old slide mount (Dot, December
 * 26, 2026). Drawn as outlines from Archivo Medium (SIL Open Font License), 21 high and 3 apart, so
 * no page and no chat picture loads another font for one line.
 */
const ALOHA = {
  width: 332,
  path: 'M2.5 0V-21H7.8L11.9 -8.3Q12.1 -7.7 12.3 -7Q12.5 -6.3 12.6 -5.7Q12.8 -5 12.9 -4.5H13.1Q13.2 -5 13.3 -5.6Q13.5 -6.3 13.7 -7Q13.8 -7.7 14 -8.3L18.1 -21H23.4V0H20V-11.5Q20 -12.7 20 -13.9Q20 -15.2 20.1 -16.2Q20.1 -17.1 20.1 -17.4H19.9Q19.8 -17.1 19.6 -16.3Q19.3 -15.5 19.1 -14.5Q18.8 -13.6 18.6 -12.9L14.4 0H11.3L7.1 -12.9Q6.9 -13.5 6.7 -14.3Q6.5 -15.1 6.3 -15.9Q6.1 -16.8 5.9 -17.4H5.7Q5.7 -16.7 5.7 -15.6Q5.7 -14.5 5.8 -13.5Q5.8 -12.4 5.8 -11.5V0ZM29.1 0 37.3 -21H41.7L50 0H46.3L44.4 -4.9H34.5L32.6 0ZM35.6 -7.8H43.3L40.9 -13.9Q40.8 -14.2 40.7 -14.7Q40.5 -15.2 40.3 -15.8Q40.1 -16.3 39.9 -16.9Q39.7 -17.6 39.5 -18H39.3Q39.1 -17.4 38.9 -16.6Q38.6 -15.8 38.3 -15.1Q38.1 -14.4 37.9 -13.9ZM55.7 0V-21H63.8Q67 -21 69.3 -19.9Q71.6 -18.8 72.8 -16.5Q74.1 -14.1 74.1 -10.5Q74.1 -6.9 72.8 -4.6Q71.6 -2.2 69.3 -1.1Q67 0 63.8 0ZM59.1 -2.9H63.7Q65.4 -2.9 66.6 -3.4Q67.9 -3.8 68.8 -4.7Q69.6 -5.6 70.1 -6.9Q70.5 -8.3 70.5 -10.2V-10.8Q70.5 -12.7 70.1 -14.1Q69.6 -15.4 68.8 -16.3Q67.9 -17.2 66.6 -17.6Q65.4 -18.1 63.7 -18.1H59.1ZM81 0V-21H97.3V-18.1H84.5V-12.2H96V-9.3H84.5V-2.9H97.5V0ZM119.3 0 113.5 -21H117.2L120.7 -7.2Q120.8 -6.8 120.9 -6.2Q121.1 -5.7 121.2 -5Q121.3 -4.4 121.4 -3.9H121.6Q121.7 -4.3 121.7 -4.7Q121.8 -5.2 121.9 -5.7Q122 -6.1 122 -6.5Q122.1 -6.9 122.2 -7.2L125.5 -21H129.9L133.2 -7.2Q133.3 -6.8 133.4 -6.2Q133.5 -5.7 133.6 -5Q133.8 -4.4 133.8 -3.9H134Q134.1 -4.3 134.2 -4.7Q134.3 -5.2 134.4 -5.6Q134.5 -6.1 134.6 -6.5Q134.7 -6.9 134.7 -7.2L138.3 -21H141.6L135.8 0H131.8L128.2 -14Q128.1 -14.5 128 -15.1Q127.9 -15.7 127.8 -16.3Q127.7 -16.9 127.6 -17.4H127.5Q127.4 -16.9 127.3 -16.3Q127.2 -15.6 127.1 -15Q127 -14.4 126.9 -14L123.4 0ZM147.4 0V-21H150.8V0ZM163.9 0V-18H157V-21H174.3V-18H167.3V0ZM180.5 0V-21H183.9V-12.2H194.6V-21H198V0H194.6V-9.3H183.9V0ZM214.7 0 222.9 -21H227.3L235.6 0H231.9L230 -4.9H220.1L218.2 0ZM221.2 -7.8H228.9L226.5 -13.9Q226.4 -14.2 226.2 -14.7Q226.1 -15.2 225.9 -15.8Q225.7 -16.3 225.5 -16.9Q225.3 -17.6 225.1 -18H224.9Q224.7 -17.4 224.5 -16.6Q224.2 -15.8 223.9 -15.1Q223.7 -14.4 223.5 -13.9ZM241.3 0V-21H244.7V-3H255.2V0ZM270.7 0.4Q267.4 0.4 265 -0.8Q262.7 -2 261.4 -4.4Q260.1 -6.8 260.1 -10.5Q260.1 -14.2 261.4 -16.6Q262.7 -19 265 -20.2Q267.4 -21.4 270.7 -21.4Q274 -21.4 276.3 -20.2Q278.7 -19 280 -16.6Q281.2 -14.2 281.2 -10.5Q281.2 -6.8 280 -4.4Q278.7 -2 276.3 -0.8Q274 0.4 270.7 0.4ZM270.7 -2.5Q272.3 -2.5 273.6 -3Q274.9 -3.5 275.9 -4.4Q276.8 -5.4 277.2 -6.8Q277.7 -8.2 277.7 -10.1V-10.8Q277.7 -12.8 277.2 -14.2Q276.8 -15.6 275.9 -16.6Q274.9 -17.5 273.6 -18Q272.3 -18.5 270.7 -18.5Q269 -18.5 267.7 -18Q266.4 -17.5 265.5 -16.6Q264.6 -15.6 264.1 -14.2Q263.7 -12.8 263.7 -10.8V-10.1Q263.7 -8.2 264.1 -6.8Q264.6 -5.4 265.5 -4.4Q266.4 -3.5 267.7 -3Q269 -2.5 270.7 -2.5ZM288.2 0V-21H291.6V-12.2H302.3V-21H305.7V0H302.3V-9.3H291.6V0ZM311.4 0 319.6 -21H324L332.2 0H328.5L326.7 -4.9H316.7L314.9 0ZM317.8 -7.8H325.5L323.2 -13.9Q323.1 -14.2 322.9 -14.7Q322.7 -15.2 322.5 -15.8Q322.3 -16.3 322.1 -16.9Q321.9 -17.6 321.8 -18H321.6Q321.4 -17.4 321.1 -16.6Q320.9 -15.8 320.6 -15.1Q320.3 -14.4 320.2 -13.9Z',
};

/** Grays for the five waves, back to front; each catches light along its crest and falls into its own shade. */
const WAVE_GRAYS = ['#9c9c9c', '#747474', '#525252', '#343434', '#161616'];

/** What `picture` paints with: the sky behind the waves and each wave's own shape. */
function waveDefs(id: string): string {
  return `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c9c9c"/><stop offset="0.45" stop-color="#ededed"/></linearGradient>` +
    LIT_WAVE_PATHS.map((wave, i) => `<clipPath id="${id}-wave${i}"><path d="${wave.fill}"/></clipPath>`).join('');
}

/** The lit waves (design system §9), printed in two inks, filling the slide's window. `view` is the stretch of sea shown. */
function picture(id: string, box: { x: number; y: number; width: number; height: number }, view = '150 0 1240 320'): string {
  const { x, y, width, height } = box;
  // The waves take the lower part of the window at their own proportions, front crests uncut.
  const band = Math.round(height * 0.82);
  const waves = LIT_WAVE_PATHS.map((w, i) =>
    `<path d="${w.fill}" fill="${WAVE_GRAYS[i]}"/><g clip-path="url(#${id}-wave${i})" fill="none" stroke="#fff">` +
    [70, 46, 26, 12].map((width) => `<path d="${w.crest}" stroke-width="${width}" stroke-opacity="0.16"/>`).join('') +
    `<path d="${w.crest}" stroke-width="7" stroke-opacity="0.85"/></g>`).join('');
  return `<g clip-path="url(#${id}-window)">` +
    `<g filter="url(#${id}-ink)">` +
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${id}-sky)"/>` +
    `<svg x="${x}" y="${y + height - band}" width="${width}" height="${band}" viewBox="${view}" preserveAspectRatio="none">${waves}</svg>` +
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${id}-screen)" opacity="0.5"/>` +
    '</g></g>';
}

/** A photo takes on slide film's color: a little less saturated, blacks lifted, warm. */
function photoDefs(id: string): string {
  return `<filter id="${id}-film" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.82"/>` +
    '<feComponentTransfer><feFuncR type="linear" slope="0.9" intercept="0.085"/><feFuncG type="linear" slope="0.88" intercept="0.075"/><feFuncB type="linear" slope="0.8" intercept="0.09"/></feComponentTransfer></filter>';
}

/** The Venture's photo filling the window; the ground alone until its address is known. */
function photoPicture(id: string, box: { x: number; y: number; width: number; height: number }, href: string): string {
  const place = `x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"`;
  return `<g clip-path="url(#${id}-window)"><rect ${place} fill="${p['--deep']}"/>` +
    `${href && `<image ${place} href="${esc(href)}" preserveAspectRatio="xMidYMid slice" filter="url(#${id}-film)"/>`}</g>`;
}

/** Fibers in the card: short, faint curls, scattered the same way every time, clear of the pressed letters. */
function fibers(width: number, height: number): string {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const marks: string[] = [];
  for (let i = 0; i < 190; i++) {
    const [x, y, turn, length] = [next() * width, next() * height, next() * Math.PI, 2 + next() * 9];
    if (y < 60 && Math.abs(x - width / 2) < 220) continue;
    const [dx, dy] = [Math.cos(turn) * length, Math.sin(turn) * length];
    marks.push(`M${x.toFixed(0)} ${y.toFixed(0)}q${(dx / 2 + dy / 4).toFixed(1)} ${(dy / 2 - dx / 4).toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}`);
  }
  return marks.join('');
}

/** The light inks a Venture's small picture can be printed in, beside deep teal. */
const INKS = ['--coral', '--butter', '--sky'];

/**
 * The small printed picture beside a Venture in a list, until it has a photo: the same sea
 * as its slide, a stretch and an ink of its own that never change, because they come from its ID.
 */
export function ventureThumbSvg(ventureId: string, id: string): string {
  let n = 7;
  for (const c of ventureId) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return wavesSvg(id, { width: 336, height: 234 }, p[INKS[n % INKS.length]], `${(n >>> 4) % 1400} 0 620 320`);
}

/** The printed sea along the foot of the log in screen. */
export function seaSvg(id: string): string {
  return wavesSvg(id, { width: 1440, height: 260 }, p['--sky'], '0 0 1440 320');
}

function wavesSvg(id: string, size: { width: number; height: number }, ink: string, view: string): string {
  const { width, height } = size;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">` +
    `<defs>${printDefs(id, ink)}${waveDefs(id)}<clipPath id="${id}-window"><rect width="${width}" height="${height}"/></clipPath></defs>` +
    `${picture(id, { x: 0, y: 0, width, height }, view)}</svg>`;
}

/** Lucide's lock (design system §7), for the SVG card. */
const LOCK_PATH = '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';

/** Where the name starts, right of the mark. */
const MARK_NAME_X = EMBLEM.width * 1.2 + 10;

/** The app's small mark, sun over waves, with its name in brick beside it when there's room. For paper. */
function slideMark(named: boolean): string {
  const mark = emblem({ ground: p['--butter'], sun: p['--sun'], sea: p['--deep'], crest: p['--sky'] });
  return `<g transform="scale(1.2)">${mark}</g>` +
    `${named ? `<path d="${NAME_PATH}" transform="translate(${MARK_NAME_X} 34) scale(${NAME_SCALE})" fill="${p['--brick']}"/>` : ''}`;
}

/** The slide's mark and name on their own, for the one-sheet's header (Dot, December 29, 2026). */
export function slideMarkSvg(): string {
  const [width, height] = [MARK_NAME_X + NAME_WIDTH * NAME_SCALE, EMBLEM.height * 1.2];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">${slideMark(true)}</svg>`;
}

/** **FROM [NAME]**, short enough to clear **MADE WITH ALOHA**: a long name ends in "…". */
const FROM_SIZE = 34;
const FROM_NAME_WIDTH = 165;
function fromLine(planner: string): string {
  const first = planner.trim().split(/\s+/)[0].toUpperCase();
  return first && `FROM ${ellipsize(first, FROM_SIZE, FROM_NAME_WIDTH, 'mono')}`;
}

/**
 * The Venture as a 35 mm slide (design system §9), as an SVG document: a paper mount with the title
 * stamped on it, its photo or the lit waves in its window, and the dates at its foot. `id` keeps gradient and
 * filter names unique when several slides share a page. It's clear around the mount, except in a
 * chat, where the whole slide sits on the app's own ground with room at its sides.
 */
export function ventureSlideSvg(f: CardFields, use: SlideUse = 'board', id = 'vs'): string {
  const { height } = cardLayout(f, use);
  const open = (h: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${h}" width="${CARD_WIDTH}" height="${h}">`;
  if (use !== 'chat') return `${open(height)}${slideParts(f, use, id)}</svg>`;
  const scale = CHAT_SLIDE_WIDTH / CARD_WIDTH;
  const x = (CARD_WIDTH - CHAT_SLIDE_WIDTH) / 2;
  const y = (CARD_HEIGHT - height * scale) / 2;
  return `${open(CARD_HEIGHT)}<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${p['--deep']}"/>` +
    `<g transform="translate(${x} ${y.toFixed(1)}) scale(${scale})">${slideParts(f, use, id)}</g></svg>`;
}

function slideParts(f: CardFields, use: SlideUse, id: string): string {
  const L = cardLayout(f, use);
  const { height } = L;
  const mid = CARD_WIDTH / 2;
  const ink = p['--ink-dark'];
  const paper = p['--paper'];
  const brick = p['--brick'];
  const w = L.window;
  const left = L.mountX;
  const right = CARD_WIDTH - L.mountX;
  const top = MOUNT.top;
  const bottom = height - MOUNT.bottom;
  const face = `x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" rx="28"`;
  const out: string[] = [];
  out.push('<defs>', stampDefs(id), f.photo === undefined ? printDefs(id) + waveDefs(id) : photoDefs(id));
  out.push(`<linearGradient id="${id}-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`);
  out.push(`<clipPath id="${id}-mount"><rect ${face}/></clipPath>`);
  out.push(`<clipPath id="${id}-window"><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16"/></clipPath>`);
  out.push('</defs>');
  out.push(`<g transform="rotate(${TILT} ${mid} ${height / 2})">`);
  // The mount: its shadow, the layers of card along its lower edge, then its face and fibers.
  out.push(`<rect ${face} transform="translate(3 17)" fill="#000" fill-opacity="0.42"/>`);
  for (const [drop, shade] of [[10, 0.4], [7, 0.22], [4, 0.34], [2, 0.16]]) {
    out.push(`<g transform="translate(0 ${drop})"><rect ${face} fill="${paper}"/><rect ${face} fill="#000" fill-opacity="${shade}"/></g>`);
  }
  out.push(`<rect ${face} fill="${paper}"/><rect ${face} fill="url(#${id}-sheen)"/>`);
  out.push(`<g clip-path="url(#${id}-mount)"><path transform="translate(${left} ${top})" d="${fibers(right - left, bottom - top)}" fill="none" stroke="#000" stroke-opacity="0.09" stroke-width="1.4"/></g>`);

  // The mount's own marks: pressed letters, the corner cross, the film size and the arrow.
  // The die was set down by hand: a little left of center, tipped against the mount's edge.
  out.push(`<path aria-hidden="true" d="${ALOHA.path}" transform="translate(${mid - 18} ${top + 31}) rotate(-2.2) translate(${-ALOHA.width / 2} 11)" fill="${ink}" filter="url(#${id}-press)"/>`);
  out.push(`<path d="M${left + 44} ${top + 48}h28m-14 -14v28" stroke="${p['--coral']}" stroke-width="5" fill="none"/>`);
  out.push(`<text transform="translate(${(left + w.x) / 2 + 6} ${w.y + w.height / 2}) rotate(-90)" text-anchor="middle" font-family="${MONO_FACE}" font-size="24" letter-spacing="5" fill="${ink}" fill-opacity="0.72">35 MM / 01</text>`);
  // Who's asking, in the corner across from the cross (Dot, PRD v0.80).
  const from = fromLine(f.planner);
  if (from) out.push(`<text x="${right - 44}" y="${top + 54}" text-anchor="end" font-family="${MONO_FACE}" font-size="${FROM_SIZE}" fill="${ink}">${esc(from)}</text>`);
  const rowY = bottom - 34;
  // The app's mark and name, small, on the foot's row. A long line of dates leaves room for the mark alone.
  const beside = use !== 'board' ? L.foot : L.deadlineLine ? { text: L.deadlineLine.toUpperCase(), size: DEADLINE_SIZE } : null;
  const lineStart = beside ? mid - (textWidth(beside.text, beside.size, 'mono') + (use !== 'board' && f.locked ? (LOCK_EM + LOCK_GAP_EM) * beside.size : 0)) / 2 : Infinity;
  const nameX = left + 32 + MARK_NAME_X;
  const named = nameX + NAME_WIDTH * NAME_SCALE + 24 <= lineStart;
  out.push(`<g aria-hidden="true" transform="translate(${left + 32} ${rowY - 34})">${slideMark(named)}</g>`);
  out.push(`<path d="M${right - 62} ${rowY}h26l-13 -24z" fill="${ink}" fill-opacity="0.62"/>`);

  // The title, stamped. Bebas Neue's capitals are 0.7 em tall, centred in the line.
  out.push(`<text x="${mid}" y="${Math.round(L.titleTop + L.titleSize * 0.85)}" text-anchor="middle" font-family="${TITLE_FACE}" font-size="${L.titleSize}" letter-spacing="${(L.titleSize * TITLE_TRACKING).toFixed(1)}" fill="${brick}" filter="url(#${id}-stamp)">${titleWords(L.title)}</text>`);

  // The window, in its dark frame, with light on the card's cut edge below it.
  out.push(`<rect x="${w.x - 4}" y="${w.y}" width="${w.width + 8}" height="${w.height + 8}" rx="20" fill="#fff"/>`);
  out.push(f.photo === undefined ? picture(id, w) : photoPicture(id, w, f.photo));
  out.push(`<rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16" fill="none" stroke="${ink}" stroke-width="9"/>`);

  if (L.foot) {
    const { text, size } = L.foot;
    const lock = f.locked ? (LOCK_EM + LOCK_GAP_EM) * size : 0;
    const start = mid - (textWidth(text, size, 'mono') + lock) / 2;
    const y = use === 'board' ? w.y + w.height + 82 : rowY;
    if (f.locked) {
      // The lock's middle sits on the middle of the capitals.
      const scale = (LOCK_EM * size) / 24;
      out.push(`<g transform="translate(${start.toFixed(1)} ${(y - size * 0.35 - 12 * scale).toFixed(1)}) scale(${scale.toFixed(3)})" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LOCK_PATH}</g>`);
    }
    out.push(`<text x="${(start + lock).toFixed(1)}" y="${y}" font-family="${MONO_FACE}" font-size="${size}" fill="${ink}">${esc(text)}</text>`);
  }
  if (f.cancelled) {
    // Stamped by hand over the slide's foot, where its dates were (CREW-13).
    const size = 70;
    const width = textWidth('CANCELLED', size, 'title', 0.08) + 52;
    out.push(`<g transform="translate(${mid} ${rowY - 16}) rotate(-2.4)" filter="url(#${id}-stamp)">` +
      `<rect x="${(-width / 2).toFixed(1)}" y="-33" width="${width.toFixed(1)}" height="66" rx="9" fill="none" stroke="${brick}" stroke-width="6"/>` +
      `<text x="${(size * 0.04).toFixed(1)}" y="24.5" text-anchor="middle" font-family="${TITLE_FACE}" font-size="${size}" letter-spacing="${(size * 0.08).toFixed(1)}" fill="${brick}">CANCELLED</text></g>`);
  }
  if (use === 'board' && L.deadlineLine) {
    out.push(`<text x="${mid}" y="${rowY}" text-anchor="middle" font-family="${MONO_FACE}" font-size="${DEADLINE_SIZE}" fill="${ink}">${esc(L.deadlineLine.toUpperCase())}</text>`);
  }
  out.push('</g>');
  return out.join('');
}

/**
 * The page's theme color on an invitation: the app's own ground, which the chat's picture sits on,
 * as a hint for the bar a chat draws under the preview. Android Messages takes its bar from the
 * picture instead (Dot's screenshot, December 23, 2026).
 */
export function previewBarColor(): string {
  return p['--deep'];
}
