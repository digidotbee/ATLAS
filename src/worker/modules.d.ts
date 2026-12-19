// Wrangler bundles these as a compiled WebAssembly module and raw bytes (wrangler.jsonc `rules`).
declare module '*.wasm' {
  const module: WebAssembly.Module;
  export default module;
}
