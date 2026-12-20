/**
 * M3 part 3 (CREW-07): the link-preview picture as a PNG, drawn from `previewCardSvg` (the title
 * over the lit waves, PRD v0.54) by resvg, a Rust SVG renderer compiled to WebAssembly. Fraunces and
 * DM Sans travel with the Worker (SIL Open Font License, `fonts/`), so every chat sees the same
 * picture; no system fonts are used.
 */
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { CARD_WIDTH, previewCardSvg, type CardFields } from '../domain/ventureCard';

let ready: Promise<void> | null = null;

/** Starts the renderer once per isolate. */
export function initRenderer(wasm: WebAssembly.Module | BufferSource): Promise<void> {
  ready ??= initWasm(wasm);
  return ready;
}

export async function cardPng(fields: CardFields, wasm: WebAssembly.Module | BufferSource, fonts: Uint8Array[]): Promise<Uint8Array> {
  await initRenderer(wasm);
  const svg = previewCardSvg(fields, 'p');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: CARD_WIDTH },
    font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: 'DM Sans' },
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
const PICTURE_DESIGN = 2;

/** A short, stable version for the card's image address, so a changed card gets a new one. */
export function cardVersion(fields: CardFields): string {
  const text = JSON.stringify({ design: PICTURE_DESIGN, ...fields });
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
