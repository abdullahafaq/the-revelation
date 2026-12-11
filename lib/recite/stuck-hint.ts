import type { ReciteMode, VisibilityMode, WordPosition } from './types.ts';

/** Show a gentle 40%-opacity hint if no new position arrives for 4 seconds while words are hidden. */
export const STUCK_HINT_MS = 4000;

export interface StuckHintInput {
  mode: ReciteMode;
  visibility: VisibilityMode;
  listening: boolean;
  lastPositionAt: number | null;
  now: number;
  expected: WordPosition | null;
}

export function resolveStuckHint(input: StuckHintInput): WordPosition | null {
  if (!input.listening) return null;
  if (input.mode !== 'practise') return null;
  if (input.visibility === 'show') return null;
  if (!input.expected || input.lastPositionAt === null) return null;
  if (input.now - input.lastPositionAt < STUCK_HINT_MS) return null;
  return input.expected;
}
