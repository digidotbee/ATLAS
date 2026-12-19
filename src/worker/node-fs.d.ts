// The renderer's test loads the wasm and fonts from disk. The repo has no Node types, so this
// declares the two calls it uses.
declare module 'node:fs' {
  export function readFileSync(path: URL | string): Uint8Array;
}
declare module 'node:url' {
  export function fileURLToPath(url: URL | string): string;
}
