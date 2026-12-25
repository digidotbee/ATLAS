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

/** Breaks a title into at most `max` lines of `width`, or null if it doesn't fit. */
export function wrap(text: string, size: number, width: number, max: number, tracking = 0): string[] | null {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, 'title', tracking) <= width) {
      line = next;
      continue;
    }
    if (!line || textWidth(word, size, 'title', tracking) > width) return null;
    lines.push(line);
    line = word;
    if (lines.length >= max) return null;
  }
  if (line) lines.push(line);
  return lines.length <= max ? lines : null;
}

/** Shortens `text` to fit `width`, ending in "…". */
export function ellipsize(text: string, size: number, width: number, face: Face, tracking = 0): string {
  if (textWidth(text, size, face, tracking) <= width) return text;
  // Whole words when at least one fits; a single long word is cut inside.
  const words = text.split(' ');
  while (words.length > 1) {
    words.pop();
    const whole = `${words.join(' ')}…`;
    if (textWidth(whole, size, face, tracking) <= width) return whole;
  }
  const cut = [...text];
  while (cut.length > 1 && textWidth(`${cut.join('').trimEnd()}…`, size, face, tracking) > width) cut.pop();
  return `${cut.join('').trimEnd()}…`;
}
