/** Rough advance widths in em, a little wide on purpose so estimates err toward more room. */
function advance(ch: string, face: 'serif' | 'sans'): number {
  if (ch === ' ') return 0.27;
  if ('iIljtf.,:;\'’!|()[]'.includes(ch)) return 0.3;
  if ('mwMW'.includes(ch)) return 0.86;
  if (/[A-Z]/.test(ch)) return face === 'serif' ? 0.7 : 0.68;
  if (/[0-9]/.test(ch)) return 0.58;
  if ('–—…+'.includes(ch)) return 0.62;
  return face === 'serif' ? 0.52 : 0.56;
}

export function textWidth(text: string, size: number, face: 'serif' | 'sans', tracking = 0): number {
  let em = 0;
  for (const ch of text) em += advance(ch, face) + tracking;
  return em * size * 1.04;
}

/** Breaks `text` into at most `max` lines of `width`, or null if it doesn't fit. */
export function wrap(text: string, size: number, width: number, max: number): string[] | null {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, 'serif') <= width) {
      line = next;
      continue;
    }
    if (!line || textWidth(word, size, 'serif') > width) return null;
    lines.push(line);
    line = word;
    if (lines.length >= max) return null;
  }
  if (line) lines.push(line);
  return lines.length <= max ? lines : null;
}

/** Shortens `text` to fit `width`, ending in "…". */
export function ellipsize(text: string, size: number, width: number, face: 'serif' | 'sans' = 'serif'): string {
  if (textWidth(text, size, face) <= width) return text;
  let cut = text;
  while (cut.length > 1 && textWidth(`${cut.trimEnd()}…`, size, face) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}
