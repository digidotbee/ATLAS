// Draws the PNG and ICO copies of public/favicon.svg. Link previews (Messages, iMessage, WhatsApp)
// and older browsers show a site icon only as a bitmap, so the SVG alone shows no icon there.
// Run after changing favicon.svg: node scripts/build-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { initWasm, Resvg } from '@resvg/resvg-wasm';

const require = createRequire(import.meta.url);
await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')));
const svg = readFileSync('public/favicon.svg', 'utf8');
const png = (size) => new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

writeFileSync('public/icon-192.png', png(192));
// iPhones fill a see-through corner with black, so the home-screen icon gets the dark ground.
const filled = svg.replace(/(<svg[^>]*>)/, '$1<rect width="32" height="32" fill="#1b2026"/>');
writeFileSync('public/apple-touch-icon.png', new Resvg(filled, { fitTo: { mode: 'width', value: 180 } }).render().asPng());

// favicon.ico: one 48px PNG inside the ICO container, for fetchers that only try /favicon.ico.
const small = png(48);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header.writeUInt8(48, 6); // width
header.writeUInt8(48, 7); // height
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(small.length, 14);
header.writeUInt32LE(22, 18); // image offset
writeFileSync('public/favicon.ico', Buffer.concat([header, Buffer.from(small)]));
console.log('Wrote public/icon-192.png, public/apple-touch-icon.png and public/favicon.ico');
