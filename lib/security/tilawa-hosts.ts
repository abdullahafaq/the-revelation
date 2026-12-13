// On-device recitation engine (Tilawa + self-hosted onnxruntime-web, D-110, D-113).
// Models and reference come from our own /listener/ (D-169); tilawa.dev stands in if that fails. Both are
// sha256-verified. ORT WASM/MJS are self-hosted
// under /ort/1.30.0/ so no third-party code runs on our origin; AudioWorklet uses a blob: URL.
export const TILAWA_HOSTS = {
  'script-src': ["'wasm-unsafe-eval'", 'blob:'],
  'connect-src': ['https://tilawa.dev'],
} as const;
