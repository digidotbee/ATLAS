/**
 * The Worker's entry (wrangler.jsonc `main`): the invite preview (invite.ts) with the card renderer
 * and its fonts, which only a Worker build can import. Card pictures are kept in Cloudflare's cache.
 */
import wasm from '@resvg/resvg-wasm/index_bg.wasm';
import bebasNeue400 from './fonts/bebas-neue-400.ttf';
import dmMono400 from './fonts/dm-mono-400.ttf';
import { cardPng } from './cardImage';
import { handle, type Env } from './invite';

// Vite's client types call a .ttf import a URL string; in the Worker it is the file's bytes.
const fonts = [bebasNeue400, dmMono400].map((f) => new Uint8Array(f as unknown as ArrayBuffer));

declare const caches: { default: { match(r: Request): Promise<Response | undefined>; put(r: Request, res: Response): Promise<void> } };

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, (fields) => cardPng(fields, wasm, fonts), caches.default);
  },
};
