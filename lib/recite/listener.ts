'use client';

import type { ModelStorage, Tilawa } from '@tilawa/core';
import { type ListenerTier, listenerTier, TIER_BYTES } from './device-tier.ts';
import { downloadView, type LoadView, nextLoadView } from './load-view.ts';
import { PartialFile, resumableFetch } from './resumable-fetch.ts';

/**
 * The one on-device listener, shared by Recite, Practise and the mushaf for the whole visit (D-169).
 * It lives in this module, not in a component, so changing page or tab never cancels the download or
 * drops the loaded model.
 */

const ORT_BASE = '/ort/1.30.0/';
const MODEL_CACHE = 'tilawa-models';
/** New connections bring nothing either for this long: stop and offer Try again. */
const STALL_MS = 60_000;
/**
 * The smallest valid ONNX model (one Identity node). Opening it starts the runtime while the real model
 * is still downloading; Tilawa would start it only afterwards.
 */
const TINY_MODEL = new Uint8Array([
  8, 8, 58, 55, 10, 16, 10, 1, 120, 18, 1, 121, 34, 8, 73, 100, 101, 110, 116, 105, 116, 121, 18, 1, 103, 90,
  15, 10, 1, 120, 18, 10, 10, 8, 8, 1, 18, 4, 10, 2, 8, 1, 98, 15, 10, 1, 121, 18, 10, 10, 8, 8, 1, 18, 4, 10,
  2, 8, 1, 66, 2, 16, 13,
]);

export interface ListenerSnapshot {
  status: 'idle' | 'loading' | 'ready';
  view: LoadView;
  tier: ListenerTier;
  /** Whether the model is already on this device; null until looked up. */
  saved: boolean | null;
}

const SERVER_SNAPSHOT: ListenerSnapshot = {
  status: 'idle',
  view: downloadView(0, TIER_BYTES.full),
  tier: 'full',
  saved: null,
};

let snapshot: ListenerSnapshot | null = null;
let loaded: Promise<Tilawa> | null = null;
let controller: AbortController | null = null;
/** The model's bytes so far, kept when a download fails or is cancelled, so the next one carries on. */
const partialModel = new PartialFile();
const subscribers = new Set<() => void>();

export function getListenerSnapshot(): ListenerSnapshot {
  if (!snapshot) {
    const tier = listenerTier(navigator);
    snapshot = { ...SERVER_SNAPSHOT, tier, view: downloadView(0, TIER_BYTES[tier]) };
  }
  return snapshot;
}

export function getServerListenerSnapshot(): ListenerSnapshot {
  return SERVER_SNAPSHOT;
}

function update(patch: Partial<ListenerSnapshot>) {
  snapshot = { ...getListenerSnapshot(), ...patch };
  for (const notify of subscribers) notify();
}

export function subscribeListener(notify: () => void): () => void {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

/** Looks once for the saved model, so the download notice shows only when there is a download. */
export async function checkListenerSaved(): Promise<void> {
  if (getListenerSnapshot().saved !== null) return;
  try {
    const keys = await (await caches.open(MODEL_CACHE)).keys();
    const { tier } = getListenerSnapshot();
    const found = keys.some((request) => request.url.includes(`-${tier}-`));
    if (getListenerSnapshot().saved === null) update({ saved: found });
  } catch {
    // Storage is blocked (some private windows): the model downloads on every visit.
    if (getListenerSnapshot().saved === null) update({ saved: false });
  }
}

/** Fetches the listener's code ahead of the tap (a hover or focus on a mic button). No model. */
export function warmListenerCode(): void {
  void import('@tilawa/core/web').catch(() => undefined);
  void import('@tilawa/core').catch(() => undefined);
}

async function startRuntime(signal: AbortSignal): Promise<void> {
  // Fetched first, into the browser's cache: if ONNX Runtime's own request fails, it refuses every later
  // try until the page reloads, so a Retry could never work.
  const files = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];
  await Promise.all(
    files.map(async (file) => {
      const response = await fetch(ORT_BASE + file, { signal });
      if (!response.ok) throw new Error(`${response.status} fetching ${file}`);
      await response.arrayBuffer();
    }),
  );
  const ort = await import('onnxruntime-web/wasm');
  ort.env.wasm.wasmPaths = ORT_BASE;
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(TINY_MODEL, { executionProviders: ['wasm'] });
  await session.release();
}

async function createListener(signal: AbortSignal, alive: () => void): Promise<Tilawa> {
  const [
    { cacheStorage, createTilawa },
    { DEFAULTS, fetchModel, MODEL_REGISTRY, ModelIntegrityError, withBase },
  ] = await Promise.all([import('@tilawa/core/web'), import('@tilawa/core')]);
  const cache = cacheStorage(MODEL_CACHE);
  const { tier } = getListenerSnapshot();
  const isModel = (key: string) => key.includes(`-${tier}-`);
  const storage: ModelStorage = {
    ...cache,
    // Saving 68 MB takes up to a second, and a full disk makes it fail. Neither should hold up a reader
    // whose model is already in memory and checked, so it happens behind the warm-up.
    put: async (key, bytes) => {
      void cache
        .put(key, bytes)
        .then(() => {
          if (isModel(key)) update({ saved: true });
        })
        .catch(() => undefined);
    },
  };

  // Tilawa's own download and checks (length, SHA-256), over connections that can be replaced midway.
  const model = fetchModel({
    tier,
    registry: withBase(MODEL_REGISTRY, DEFAULTS.assetBase),
    storage,
    fetch: resumableFetch(signal, partialModel),
    onProgress: (loadedBytes, total) => {
      const { view } = getListenerSnapshot();
      const next = nextLoadView(view, loadedBytes, total);
      if (next !== view) update({ view: next });
      alive();
    },
  }).then((fetched) => {
    update({ view: { kind: 'ready-soon' } });
    alive();
    partialModel.clear();
    return fetched.bytes;
  });
  try {
    const [tilawa] = await Promise.all([
      createTilawa({
        tier,
        telemetry: false,
        threads: 1,
        wasmPaths: ORT_BASE,
        signal,
        // Tilawa loads its reference file meanwhile, then finds the model as if it had been saved.
        storage: { ...storage, get: (key) => (isModel(key) ? model : cache.get(key)) },
      }),
      startRuntime(signal),
    ]);
    return tilawa;
  } catch (error) {
    if (!(error instanceof ModelIntegrityError)) throw error;
    // Bytes that failed their check are no start for another try. Tilawa's error carries no name, and a
    // production build renames its class, so it is named here for `classifyReciteError`.
    partialModel.clear();
    throw Object.assign(new Error(error.message, { cause: error }), { name: 'ModelIntegrityError' });
  }
}

/**
 * The loaded listener. Every caller shares one load: a second call joins the download already running.
 * After a failure or `cancelListenerLoad()`, the next call starts again.
 */
export function loadListener(): Promise<Tilawa> {
  if (loaded) return loaded;
  const abort = new AbortController();
  controller = abort;
  let stalled = false;
  let timer = 0;
  const alive = () => {
    window.clearTimeout(timer);
    if (getListenerSnapshot().view.kind !== 'download') return;
    timer = window.setTimeout(() => {
      stalled = true;
      abort.abort();
    }, STALL_MS);
  };

  const { saved, tier } = getListenerSnapshot();
  update({
    status: 'loading',
    view: saved ? { kind: 'ready-soon' } : downloadView(partialModel.size, TIER_BYTES[tier]),
  });
  alive();

  const load = createListener(abort.signal, alive).then(
    (tilawa) => {
      window.clearTimeout(timer);
      update({ status: 'ready' });
      return tilawa;
    },
    (error: unknown) => {
      window.clearTimeout(timer);
      if (loaded === load) {
        loaded = null;
        update({ status: 'idle' });
      }
      const cancelled = abort.signal.aborted && !stalled;
      // Whichever half failed, the other half stops too; the next try starts clean.
      abort.abort();
      throw stalled
        ? new Error('The listener download stalled')
        : cancelled
          ? new DOMException('Cancelled', 'AbortError')
          : error;
    },
  );
  loaded = load;
  // A page may leave before the load settles; its failure then shows on the next tap.
  load.catch(() => undefined);
  return load;
}

/** The reader pressed Cancel: stop the download. Leaving the page or the tab never calls this. */
export function cancelListenerLoad(): void {
  if (getListenerSnapshot().status !== 'loading') return;
  loaded = null;
  controller?.abort();
  update({ status: 'idle' });
}
