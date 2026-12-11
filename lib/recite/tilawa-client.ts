'use client';

import type { LoadProgress, Tilawa } from '@tilawa/core';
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
