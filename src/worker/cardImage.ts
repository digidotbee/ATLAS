/**
 * M3 part 3 (CREW-07): the link-preview picture as a PNG, drawn from `ventureSlideSvg` (the slide
 * with its title and dates, PRD v0.73) by resvg, a Rust SVG renderer compiled to WebAssembly. Bebas Neue
 * and DM Mono travel with the Worker (SIL Open Font License, `fonts/`), so every chat sees the same
 * picture; no system fonts are used.
 */
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { CARD_WIDTH, ventureSlideSvg, type CardFields } from '../domain/ventureCard';

let ready: Promise<void> | null = null;

/** Starts the renderer once per isolate. */
export function initRenderer(wasm: WebAssembly.Module | BufferSource): Promise<void> {
  ready ??= initWasm(wasm);
  return ready;
}

/** The renderer's fonts have no emoji and would draw an empty box, so the picture leaves them out. */
function drawable(title: string): string {
  return title.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f\u20e3]/gu, '').replace(/\s+/g, ' ').trim();
}

export async function cardPng(fields: CardFields, wasm: WebAssembly.Module | BufferSource, fonts: Uint8Array[]): Promise<Uint8Array> {
  await initRenderer(wasm);
  const svg = ventureSlideSvg({ ...fields, title: drawable(fields.title), planner: drawable(fields.planner) }, 'chat', 'p');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: CARD_WIDTH },
    font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: 'Bebas Neue' },
  });
  try {
    const image = resvg.render();
    try {
      return image.asPng();
    } finally {
      image.free();
    }
  } finally {
    resvg.free();
  }
}

/** Changes whenever the picture's design does, so cached pictures of an older design are left behind. */
const PICTURE_DESIGN = 6;

/** A short, stable version for the card's image address, so a changed card gets a new one. */
export function cardVersion(fields: CardFields): string {
  const text = JSON.stringify({ design: PICTURE_DESIGN, ...fields });
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
