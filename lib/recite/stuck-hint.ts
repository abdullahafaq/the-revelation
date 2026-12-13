import type { WordPosition } from './types.ts';

/** A silence this long while words are hidden shows the next one faintly. */
export const STUCK_HINT_MS = 4000;

export interface StuckHintInput {
  /** Whether any words are hidden: there is nothing to hint at when all of them show. */
  hiding: boolean;
  listening: boolean;
  /** When the listener last heard a word; null before the first, so getting ready is never "stuck". */
  lastWordAt: number | null;
  now: number;
  expected: WordPosition | null;
}

export function resolveStuckHint(input: StuckHintInput): WordPosition | null {
  if (!input.hiding || !input.listening || input.lastWordAt === null) return null;
  return input.now - input.lastWordAt >= STUCK_HINT_MS ? input.expected : null;
}
