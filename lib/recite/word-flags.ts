import type { ArabicWordState } from '@/components/reader/ArabicLine';

/** A word's look, packed into one character, so a verse re-renders only when one of its words changes. */
const FLAGS = ['hidden', 'revealed', 'recited', 'slip', 'hint'] as const;
const BASE = 48;

export function packWordState(state: ArabicWordState): string {
  return String.fromCharCode(FLAGS.reduce((bits, flag, i) => bits | (state[flag] ? 1 << i : 0), 0) + BASE);
}

export function unpackWordState(packed: string, index: number): ArabicWordState {
  const bits = packed.charCodeAt(index) - BASE;
  return {
    hidden: (bits & 1) > 0,
    revealed: (bits & 2) > 0,
    recited: (bits & 4) > 0,
    slip: (bits & 8) > 0,
    hint: (bits & 16) > 0,
  };
}
