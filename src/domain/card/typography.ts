/** The slide's two faces: Bebas Neue, always in capitals, for the title; DM Mono for the rest. */
export type Face = 'title' | 'mono';

/** Advance widths in em, from the fonts' own tables, rounded up so estimates err toward more room. */
function advance(ch: string, face: Face): number {
  if (face === 'mono') return ch.codePointAt(0)! > 0x2fff ? 1.1 : 0.6;
  if (ch === ' ') return 0.17;
  if ('.,:;\'‘’ʻ!|I'.includes(ch)) return 0.21;
  if ('–-J()'.includes(ch)) return 0.31;
  if ('MW…—'.includes(ch)) return 0.58;
  if (ch.codePointAt(0)! > 0x2fff) return 1.1;
  return 0.43;
}

export function textWidth(text: string, size: number, face: Face, tracking = 0): number {
  let em = 0;
  for (const ch of face === 'title' ? text.toUpperCase() : text) em += advance(ch, face) + tracking;
  return em * size;
}

const LONGEST_LINE = 300;

/** Shortens `text` to fit `width`, ending in "…". */
export function ellipsize(text: string, size: number, width: number, face: Face, tracking = 0): string {
  if (textWidth(text, size, face, tracking) <= width) return text;
  // No line on the slide holds this many letters, and shortening a pasted page of text letter by
  // letter would freeze the page and the Worker.
  const start = [...text].slice(0, LONGEST_LINE);
  // Whole words when at least one fits; a single long word is cut inside.
  const words = start.join('').split(' ');
  while (words.length > 1) {
    words.pop();
    const whole = `${words.join(' ')}…`;
    if (textWidth(whole, size, face, tracking) <= width) return whole;
  }
  const cut = start;
  while (cut.length > 1 && textWidth(`${cut.join('').trimEnd()}…`, size, face, tracking) > width) cut.pop();
  return `${cut.join('').trimEnd()}…`;
}
