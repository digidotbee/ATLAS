/**
 * M3 part 3 (CREW-07): the Venture card as a PNG for link previews, drawn from the same SVG as the
 * app's card (`ventureCardSvg`) by resvg, a Rust SVG renderer compiled to WebAssembly. Fraunces and
 * DM Sans travel with the Worker (SIL Open Font License, `fonts/`), so every chat sees the same
 * picture; no system fonts are used.
 */
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { CARD_WIDTH, ventureCardSvg, type CardFields } from '../domain/ventureCard';

let ready: Promise<void> | null = null;

/** Starts the renderer once per isolate. */
export function initRenderer(wasm: WebAssembly.Module | BufferSource): Promise<void> {
  ready ??= initWasm(wasm);
  return ready;
}

export async function cardPng(fields: CardFields, wasm: WebAssembly.Module | BufferSource, fonts: Uint8Array[]): Promise<Uint8Array> {
  await initRenderer(wasm);
  const svg = ventureCardSvg(fields, 'p');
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

/** A short, stable version for the card's image address, so a changed card gets a new one. */
export function cardVersion(fields: CardFields): string {
  const text = JSON.stringify(fields);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
