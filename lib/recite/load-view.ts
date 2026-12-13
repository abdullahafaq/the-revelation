import type { LoadProgress } from '@tilawa/core';

/** What the reader is told while the listener loads: real megabytes, then "Getting ready". */
export type LoadView =
  | { kind: 'download'; mb: number; totalMb: number; fraction: number }
  | { kind: 'ready-soon' };

const MB = 1_000_000;

export function downloadView(loaded: number, total: number): LoadView {
  return {
    kind: 'download',
    mb: Math.floor(loaded / MB),
    totalMb: Math.round(total / MB),
    fraction: total > 0 ? Math.min(1, loaded / total) : 0,
  };
}

/**
 * The view after one of Tilawa's progress events. Only the model counts as the download: it is the size
 * the reader was told. The reference file and the runtime arrive beside it and finish first.
 */
export function nextLoadView(prev: LoadView, p: LoadProgress): LoadView {
  if (p.stage === 'warmup') return { kind: 'ready-soon' };
  if (p.stage !== 'model') return prev;
  if (p.fromCache || p.loaded >= p.total) return { kind: 'ready-soon' };
  const next = downloadView(p.loaded, p.total);
  // The model arrives in thousands of small pieces; one render per megabyte is enough.
  return prev.kind === 'download' && next.kind === 'download' && prev.mb === next.mb ? prev : next;
}
