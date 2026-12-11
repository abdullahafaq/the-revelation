// On-device recitation engine (Tilawa + onnxruntime-web, D-110).
// Models, reference and ORT WASM/MJS load from tilawa.dev; AudioWorklet loads from a blob: URL.
export const TILAWA_HOSTS = {
  'script-src': ["'wasm-unsafe-eval'", 'https://tilawa.dev', 'blob:'],
  'connect-src': ['https://tilawa.dev'],
} as const;
