import { describe, expect, it } from 'vitest';
import { resolveStuckHint, STUCK_HINT_MS, type StuckHintInput } from './stuck-hint.ts';

describe('resolveStuckHint', () => {
  const expected = { surah: 112, ayah: 3, word: 2 };
  const input: StuckHintInput = {
    hiding: true,
    listening: true,
    lastWordAt: 1000,
    now: 1000 + STUCK_HINT_MS,
    expected,
  };

  it('shows the expected word after the silence, not before', () => {
    expect(resolveStuckHint(input)).toEqual(expected);
    expect(resolveStuckHint({ ...input, now: input.now - 1 })).toBeNull();
  });

  it('never hints while paused, with every word showing, or before the first word', () => {
    expect(resolveStuckHint({ ...input, listening: false })).toBeNull();
    expect(resolveStuckHint({ ...input, hiding: false })).toBeNull();
    expect(resolveStuckHint({ ...input, lastWordAt: null })).toBeNull();
  });
});
