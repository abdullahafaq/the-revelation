'use client';

import type { LoadProgress, Tilawa } from '@tilawa/core';
import type { PreparedMicrophone } from '@tilawa/core/web';
import type { ReciteErrorKind } from './types.ts';

type TilawaWebModule = typeof import('@tilawa/core/web');

let cachedModule: TilawaWebModule | null = null;

/**
 * Mirrors Tilawa's `tier: 'auto'` heuristic for displaying the model size before the first tap:
 * lite (25 MB) on phones/coarse-pointer viewports, full (68 MB) on desktop (D-116).
 */
export function estimateModelTier(): 'lite' | 'full' {
  if (typeof window === 'undefined') return 'full';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const narrow = window.innerWidth < 768;
  return coarse || narrow ? 'lite' : 'full';
}

export function isBrowserSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof WebAssembly === 'undefined') return false;
  if (typeof AudioContext === 'undefined') return false;
  return true;
}

export function classifyReciteError(error: unknown): ReciteErrorKind {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'insecure-context';
  }
  if (error && typeof error === 'object') {
    const name = 'name' in error ? String((error as { name?: unknown }).name) : '';
    const reason = 'reason' in error ? String((error as { reason?: unknown }).reason) : '';
    if (name === 'MicrophoneError') {
      if (reason === 'denied') return 'mic-denied';
      if (reason === 'insecure-context') return 'insecure-context';
      return 'mic-unavailable';
    }
    if (name === 'ModelIntegrityError') return 'integrity-failed';
    if (name === 'TilawaLoadError' || name === 'ModelBudgetError') return 'download-failed';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'mic-denied';
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'mic-unavailable';
  }
  return 'download-failed';
}

async function loadTilawaModule(): Promise<TilawaWebModule> {
  if (cachedModule) return cachedModule;
  cachedModule = await import('@tilawa/core/web');
  return cachedModule;
}

/**
 * Dynamically imports `@tilawa/core/web` and initialises Tilawa on-device.
 * Always passes `telemetry: false` and `threads: 1` (no SharedArrayBuffer / COOP needed).
 */
export async function initTilawa(options: {
  onProgress?: (progress: LoadProgress) => void;
  signal?: AbortSignal;
}): Promise<Tilawa> {
  if (!isBrowserSupported()) {
    throw new Error('unsupported');
  }
  const mod = await loadTilawaModule();
  return mod.createTilawa({
    tier: 'auto',
    telemetry: false,
    threads: 1,
    wasmPaths: '/ort/1.30.0/',
    ...(options.onProgress ? { onProgress: options.onProgress } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

/**
 * iOS shows the microphone prompt, and lets audio start, only while the user's tap is fresh; the first
 * model download takes far longer than that, so asking at `listen()` was refused without a prompt and
 * read as "blocked". Call this synchronously at the top of the tap handler and pass the result to
 * `listen(session, { prepared })`, which takes ownership; release it if `listen()` is never reached
 * (D-125). Mirrors Tilawa's own `prepareMicrophone()`, whose module isn't loaded yet at the first tap.
 */
export function prepareMicrophone(): PreparedMicrophone | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
  const devices = navigator.mediaDevices;
  if (!devices?.getUserMedia) return null;
  const context = new AudioContext();
  void context.resume().catch(() => {});
  const stream = devices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  stream.catch(() => {});
  let released = false;
  return {
    context,
    stream,
    release() {
      if (released) return;
      released = true;
      void stream.then(
        (s) => {
          for (const track of s.getTracks()) track.stop();
        },
        () => {},
      );
      void context.close().catch(() => {});
    },
  };
}
