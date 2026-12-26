import tokens from '../../wildstrom/tokens.json';
import { LIT_WAVE_PATHS } from '../litWaves';
import type { CardFields } from './fields';
import {
  CARD_WIDTH, DEADLINE_SIZE, LOCK_EM, LOCK_GAP_EM, TITLE_TRACKING, cardLayout, type SlideUse,
} from './layout';
import { textWidth } from './typography';

/** A picture can't read CSS variables, so its colors come straight from the tokens. */
const p: Record<string, string> = tokens.tokens;

const TITLE_FACE = "'Bebas Neue', 'Arial Narrow', sans-serif";
const MONO_FACE = "'DM Mono', Menlo, Consolas, monospace";
/** How far the slide is turned, as if set down by hand. */
const TILT = -1.2;
/** The mount's edges inside the drawing, leaving room for its turn and its lower edge. */
const MOUNT = { x: 20, top: 32, bottom: 38 };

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
function printDefs(id: string): string {
  const [dark, light] = [channels(p['--deep']), channels(p['--sky'])];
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
    '<feFlood flood-color="#000" flood-opacity="0.45"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="soft" operator="out" result="dent"/>' +
    '<feFlood flood-color="#fff"/><feComposite in2="low" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="lip"/>' +
    '<feComponentTransfer in="SourceGraphic" result="floor"><feFuncA type="linear" slope="0.13"/></feComponentTransfer><feMerge><feMergeNode in="lip"/><feMergeNode in="floor"/><feMergeNode in="dent"/></feMerge></filter>';
}

/**
 * MADE WITH ALOHA in wide, open capitals, like the maker's line on an old slide mount (Dot, December
 * 26, 2026). Drawn as outlines from Jost SemiBold (SIL Open Font License), 22 high and 9.5 apart, so
 * no page and no chat picture loads another font for one line.
 */
const ALOHA = {
  width: 425,
  path: 'M7.2 -12.3 13.6 -2 20 -12.3 21.4 0H26.1L22.8 -23.1L13.6 -8.9L4.4 -23.1L1.1 0H5.8ZM42.1 -5H53.8L53.2 -8.5H42.7ZM47.9 -14.9 51.2 -7.2 51.2 -6.1 54 0H59.1L47.9 -23.3L36.7 0H41.8L44.7 -6.3L44.6 -7.3ZM70.9 -22V0H75.6V-22ZM78.4 0Q81.9 0 84.5 -1.4Q87.1 -2.7 88.5 -5.2Q90 -7.6 90 -11Q90 -14.4 88.5 -16.8Q87.1 -19.3 84.5 -20.6Q81.9 -22 78.4 -22H73.8V-17.9H78.3Q79.7 -17.9 81 -17.5Q82.3 -17.1 83.3 -16.3Q84.2 -15.4 84.8 -14.1Q85.3 -12.8 85.3 -11Q85.3 -9.2 84.8 -7.9Q84.2 -6.6 83.3 -5.7Q82.3 -4.9 81 -4.5Q79.7 -4.1 78.3 -4.1H73.8V0ZM105.8 0H116.9V-3.8H105.8ZM105.8 -18.2H116.9V-22H105.8ZM105.8 -9.8H116.3V-13.5H105.8ZM102.9 -22V0H107.3V-22ZM164.7 -8.3 158.5 -23.1 152.4 -8.3 147.6 -22H142.3L151.6 1.2L158.5 -13.2L165.4 1.2L174.7 -22H169.4ZM186.7 -22V0H191.3V-22ZM203.3 -17.9H209.2V0H213.7V-17.9H219.7V-22H203.3ZM233.2 -9.7H249.4V-13.7H233.2ZM246.5 -22V0H251V-22ZM231.7 -22V0H236.2V-22ZM281.9 -5H293.5L293 -8.5H282.4ZM287.7 -14.9 291 -7.2 290.9 -6.1 293.7 0H298.8L287.7 -23.3L276.5 0H281.6L284.5 -6.3L284.4 -7.3ZM310.7 -22V0H324V-3.9H315.2V-22ZM339.5 -11Q339.5 -13.1 340.4 -14.8Q341.3 -16.4 342.8 -17.3Q344.4 -18.3 346.4 -18.3Q348.5 -18.3 350 -17.3Q351.6 -16.4 352.4 -14.8Q353.3 -13.1 353.3 -11Q353.3 -8.9 352.4 -7.3Q351.5 -5.6 350 -4.7Q348.5 -3.7 346.4 -3.7Q344.4 -3.7 342.8 -4.7Q341.3 -5.6 340.4 -7.3Q339.5 -8.9 339.5 -11ZM334.8 -11Q334.8 -8.5 335.7 -6.4Q336.5 -4.3 338.1 -2.7Q339.6 -1.1 341.8 -0.3Q343.9 0.6 346.4 0.6Q349 0.6 351.1 -0.3Q353.2 -1.1 354.8 -2.7Q356.3 -4.3 357.2 -6.4Q358 -8.5 358 -11Q358 -13.5 357.2 -15.6Q356.3 -17.7 354.7 -19.2Q353.2 -20.8 351 -21.6Q348.9 -22.4 346.4 -22.4Q344 -22.4 341.8 -21.6Q339.7 -20.8 338.1 -19.2Q336.6 -17.7 335.7 -15.6Q334.8 -13.5 334.8 -11ZM372.5 -9.7H388.7V-13.7H372.5ZM385.8 -22V0H390.3V-22ZM371 -22V0H375.5V-22ZM407.6 -5H419.2L418.7 -8.5H408.1ZM413.3 -14.9 416.7 -7.2 416.6 -6.1 419.4 0H424.5L413.3 -23.3L402.2 0H407.3L410.2 -6.3L410.1 -7.3Z',
};

/** Grays for the five waves, back to front; each catches light along its crest and falls into its own shade. */
const WAVE_GRAYS = ['#9c9c9c', '#747474', '#525252', '#343434', '#161616'];

/** The lit waves (design system §9), printed in two inks, filling the slide's window. */
function picture(id: string, box: { x: number; y: number; width: number; height: number }): string {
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
    `<svg x="${x}" y="${y + height - band}" width="${width}" height="${band}" viewBox="150 0 1240 320" preserveAspectRatio="none">${waves}</svg>` +
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${id}-screen)" opacity="0.5"/>` +
    '</g></g>';
}

/** Lucide's lock (design system §7), for the SVG card. */
const LOCK_PATH = '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';

/**
 * The Venture as a 35 mm slide (design system §9), as an SVG document: a paper mount with the title
 * stamped on it, the lit waves in its window, and the dates at its foot. `id` keeps gradient and
 * filter names unique when several slides share a page. The chat's picture sits on the app's own
 * ground; the others are clear around the mount.
 */
export function ventureSlideSvg(f: CardFields, use: SlideUse = 'board', id = 'vs'): string {
  const L = cardLayout(f, use);
  const { height } = L;
  const mid = CARD_WIDTH / 2;
  const ink = p['--ink-dark'];
  const paper = p['--paper'];
  const brick = p['--brick'];
  const w = L.window;
  const left = MOUNT.x;
  const right = CARD_WIDTH - MOUNT.x;
  const top = MOUNT.top;
  const bottom = height - MOUNT.bottom;
  const cut = 16;
  const mount = `M${left + cut} ${top}H${right - cut}L${right} ${top + cut}V${bottom - cut}L${right - cut} ${bottom}H${left + cut}L${left} ${bottom - cut}V${top + cut}Z`;
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="${CARD_WIDTH}" height="${height}">`);
  out.push('<defs>', printDefs(id), stampDefs(id));
  out.push(`<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c9c9c"/><stop offset="0.45" stop-color="#ededed"/></linearGradient>`);
  LIT_WAVE_PATHS.forEach((wave, i) => out.push(`<clipPath id="${id}-wave${i}"><path d="${wave.fill}"/></clipPath>`));
  out.push(`<clipPath id="${id}-window"><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16"/></clipPath>`);
  out.push('</defs>');
  if (use === 'chat') out.push(`<rect width="${CARD_WIDTH}" height="${height}" fill="${p['--deep']}"/>`);
  out.push(`<g transform="rotate(${TILT} ${mid} ${height / 2})">`);
  // The mount: its lower edge in shade, its face, and a line of light along the top.
  out.push(`<path d="${mount}" transform="translate(0 9)" fill="${use === 'chat' ? p['--reef'] : p['--deep']}"/>`);
  out.push(`<path d="${mount}" fill="${paper}"/>`);
  out.push(`<path d="M${left + cut} ${top + 2}H${right - cut}" stroke="#fff" stroke-width="3"/>`);

  // The mount's own marks: pressed letters, the corner cross, the film size and the arrow.
  // The die was set down by hand: a little left of center, tipped against the mount's edge.
  out.push(`<path aria-hidden="true" d="${ALOHA.path}" transform="translate(${mid - 26} ${top + 31}) rotate(-2.2) translate(${-ALOHA.width / 2} 11)" fill="${ink}" filter="url(#${id}-press)"/>`);
  out.push(`<path d="M${left + 44} ${top + 48}h28m-14 -14v28" stroke="${p['--coral']}" stroke-width="5" fill="none"/>`);
  out.push(`<text transform="translate(${left + 72} ${w.y + w.height / 2}) rotate(-90)" text-anchor="middle" font-family="${MONO_FACE}" font-size="22" letter-spacing="5" fill="${ink}" fill-opacity="0.72">35 MM / 01</text>`);
  const rowY = bottom - 34;
  out.push(`<text x="${left + 36}" y="${rowY}" font-family="${TITLE_FACE}" font-size="40" letter-spacing="1.5" fill="${brick}">ORIVOIR</text>`);
  out.push(`<path d="M${right - 62} ${rowY}h26l-13 -24z" fill="${ink}" fill-opacity="0.62"/>`);

  // The title, stamped. Bebas Neue's capitals are 0.7 em tall, centred in each line.
  const lines = L.titleLines
    .map((line, i) => `<tspan x="${mid}" y="${Math.round(L.titleTop + i * L.titleSize + L.titleSize * 0.85)}">${titleWords(line)}</tspan>`)
    .join('');
  out.push(`<text text-anchor="middle" font-family="${TITLE_FACE}" font-size="${L.titleSize}" letter-spacing="${(L.titleSize * TITLE_TRACKING).toFixed(1)}" fill="${brick}" filter="url(#${id}-stamp)">${lines}</text>`);

  // The window, in its dark frame.
  out.push(picture(id, w));
  out.push(`<rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16" fill="none" stroke="${ink}" stroke-width="9"/>`);

  if (L.foot) {
    const { text, size } = L.foot;
    const lock = f.locked ? (LOCK_EM + LOCK_GAP_EM) * size : 0;
    const start = mid - (textWidth(text, size, 'mono') + lock) / 2;
    const y = use === 'invite' ? rowY : w.y + w.height + 72;
    if (f.locked) {
      // The lock's middle sits on the middle of the capitals.
      const scale = (LOCK_EM * size) / 24;
      out.push(`<g transform="translate(${start.toFixed(1)} ${(y - size * 0.35 - 12 * scale).toFixed(1)}) scale(${scale.toFixed(3)})" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LOCK_PATH}</g>`);
    }
    out.push(`<text x="${(start + lock).toFixed(1)}" y="${y}" font-family="${MONO_FACE}" font-size="${size}" fill="${ink}">${esc(text)}</text>`);
  }
  if (use === 'board' && L.deadlineLine) {
    out.push(`<text x="${mid}" y="${rowY}" text-anchor="middle" font-family="${MONO_FACE}" font-size="${DEADLINE_SIZE}" fill="${ink}">${esc(L.deadlineLine.toUpperCase())}</text>`);
  }
  out.push('</g></svg>');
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
