/**
 * M3 part 3 (CREW-07): the link-preview picture, a PNG, or a JPEG when it has a photo, drawn from `ventureSlideSvg` (the slide
 * with its title and dates, PRD v0.73) by resvg, a Rust SVG renderer compiled to WebAssembly. Bebas Neue
 * and DM Mono travel with the Worker (SIL Open Font License, `fonts/`), so every chat sees the same
 * picture; no system fonts are used.
 */
import encodeJpeg, { init as initJpeg } from '@jsquash/jpeg/encode';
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

let jpegReady: Promise<void> | null = null;

/** Quality 85 keeps the slide's small letters clean at about a quarter of WhatsApp's 600 KB. */
const JPEG_QUALITY = 85;

/**
 * The picture: a PNG, or, with a photo, a JPEG by MozJPEG (`@jsquash/jpeg`, Apache-2.0), because the
 * renderer only writes PNGs and a photo's would be too large for a chat.
 */
export async function cardPicture(fields: CardFields, wasm: { renderer: WebAssembly.Module | BufferSource; jpeg: WebAssembly.Module }, fonts: Uint8Array[]): Promise<Uint8Array> {
  await initRenderer(wasm.renderer);
  const svg = ventureSlideSvg({ ...fields, title: drawable(fields.title), planner: drawable(fields.planner) }, 'chat', 'p');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: CARD_WIDTH },
    font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: 'Bebas Neue' },
  });
  try {
    const image = resvg.render();
    try {
      if (!fields.photo) return image.asPng();
      jpegReady ??= initJpeg(wasm.jpeg);
      await jpegReady;
      const { width, height } = image;
      const data = new Uint8ClampedArray(image.pixels);
      return new Uint8Array(await encodeJpeg({ data, width, height, colorSpace: 'srgb' }, { quality: JPEG_QUALITY }));
    } finally {
      image.free();
    }
  } finally {
    resvg.free();
  }
}

/** Changes whenever the picture's design does, so cached pictures of an older design are left behind. */
const PICTURE_DESIGN = 7;

/** A short, stable version for the card's image address, so a changed card gets a new one. */
export function cardVersion(fields: CardFields): string {
  const text = JSON.stringify({ design: PICTURE_DESIGN, ...fields });
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
