// The renderer's test loads the wasm and fonts from disk. The repo has no Node types, so this
// declares the calls it and vite.config.ts use.
declare module 'node:fs' {
  export function readFileSync(path: URL | string): Uint8Array;
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
}
declare module 'node:url' {
  export function fileURLToPath(url: URL | string): string;
}
