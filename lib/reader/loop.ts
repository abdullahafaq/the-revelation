export type LoopRepeat = 1 | 3 | 5 | 'infinite';

export const LOOP_REPEATS: readonly LoopRepeat[] = [1, 3, 5, 'infinite'];

export interface LoopConfig {
  startAyah: number;
  endAyah: number;
  repeat: LoopRepeat;
  /** 1-based pass currently playing. */
  currentPass: number;
}

/** Create a clamped, ordered loop range starting on pass 1. */
export function createLoop(
  startAyah: number,
  endAyah: number,
  repeat: LoopRepeat,
  maxAyah: number,
): LoopConfig {
  const max = Math.max(1, Math.floor(maxAyah));
  const a = Math.min(max, Math.max(1, Math.floor(startAyah)));
  const b = Math.min(max, Math.max(1, Math.floor(endAyah)));
  return {
    startAyah: Math.min(a, b),
    endAyah: Math.max(a, b),
    repeat,
    currentPass: 1,
  };
}

export type LoopBoundaryResult =
  | { action: 'none' }
  | { action: 'seek-start'; nextLoop: LoopConfig }
  | { action: 'finish' };

/**
 * Decides what should happen when the playhead reaches `ms` relative to the loop end verse's `endVerseToMs`.
 */
export function evaluateLoopBoundary(
  loop: LoopConfig | null,
  ms: number,
  endVerseToMs: number,
): LoopBoundaryResult {
  if (!loop || ms < endVerseToMs) return { action: 'none' };
  if (loop.repeat === 'infinite' || loop.currentPass < loop.repeat) {
    return {
      action: 'seek-start',
      nextLoop: { ...loop, currentPass: loop.currentPass + 1 },
    };
  }
  return { action: 'finish' };
}

/** Formats the player status line, e.g. "Loop 2 of 5 · 18:1–18:4" or "Loop ∞ · 18:1–18:4". */
export function formatLoopStatus(
  loop: LoopConfig,
  surah: number,
  templates: { finite: string; infinite: string },
): string {
  const range =
    loop.startAyah === loop.endAyah
      ? `${surah}:${loop.startAyah}`
      : `${surah}:${loop.startAyah}–${surah}:${loop.endAyah}`;
  if (loop.repeat === 'infinite') {
    return templates.infinite.replace('{range}', range);
  }
  return templates.finite
    .replace('{pass}', String(loop.currentPass))
    .replace('{total}', String(loop.repeat))
    .replace('{range}', range);
}
