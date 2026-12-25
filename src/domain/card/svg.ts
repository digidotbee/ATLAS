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

/** Ink that didn't take everywhere: fine specks missing from the stamped title. */
function stampDefs(id: string): string {
  return `<filter id="${id}-worn" x="-2%" y="-5%" width="104%" height="110%" color-interpolation-filters="sRGB">` +
    '<feTurbulence type="fractalNoise" baseFrequency="0.11 0.16" numOctaves="3" seed="7" result="n"/>' +
    '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 0 0 0 -2.35" result="holes"/>' +
    '<feComposite in="SourceGraphic" in2="holes" operator="in"/></filter>';
}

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
  const press = `x="${mid}" text-anchor="middle" font-family="${TITLE_FACE}" font-size="26" letter-spacing="4"`;
  out.push(`<g aria-hidden="true"><text ${press} y="${top + 41}" fill="#fff">MADE WITH ALOHA</text><text ${press} y="${top + 39}" fill="${ink}" fill-opacity="0.26">MADE WITH ALOHA</text></g>`);
  out.push(`<path d="M${left + 44} ${top + 48}h28m-14 -14v28" stroke="${p['--coral']}" stroke-width="5" fill="none"/>`);
  out.push(`<text transform="translate(${left + 72} ${w.y + w.height / 2}) rotate(-90)" text-anchor="middle" font-family="${MONO_FACE}" font-size="22" letter-spacing="5" fill="${ink}" fill-opacity="0.72">35 MM / 01</text>`);
  const rowY = bottom - 34;
  out.push(`<text x="${left + 36}" y="${rowY}" font-family="${TITLE_FACE}" font-size="40" letter-spacing="1.5" fill="${brick}">ORIVOIR</text>`);
  out.push(`<path d="M${right - 62} ${rowY}h26l-13 -24z" fill="${ink}" fill-opacity="0.62"/>`);

  // The title, stamped. Bebas Neue's capitals are 0.7 em tall, centred in each line.
  const lines = L.titleLines
    .map((line, i) => `<tspan x="${mid}" y="${Math.round(L.titleTop + i * L.titleSize + L.titleSize * 0.85)}">${titleWords(line)}</tspan>`)
    .join('');
  out.push(`<text text-anchor="middle" font-family="${TITLE_FACE}" font-size="${L.titleSize}" letter-spacing="${(L.titleSize * TITLE_TRACKING).toFixed(1)}" fill="${brick}" filter="url(#${id}-worn)">${lines}</text>`);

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
