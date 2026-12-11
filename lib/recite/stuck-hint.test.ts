import { describe, expect, it } from 'vitest';
import { resolveStuckHint, STUCK_HINT_MS } from './stuck-hint.ts';

describe('resolveStuckHint', () => {
  const expected = { surah: 112, ayah: 3, word: 2 };

  it('returns null before 4 seconds have elapsed', () => {
    expect(
      resolveStuckHint({
        mode: 'practise',
        visibility: 'hide',
        listening: true,
        lastPositionAt: 1000,
        now: 1000 + STUCK_HINT_MS - 1,
        expected,
      }),
    ).toBeNull();
  });

  it('returns the expected word at or after 4 seconds when words are hidden', () => {
    expect(
      resolveStuckHint({
        mode: 'practise',
        visibility: 'hide',
        listening: true,
        lastPositionAt: 1000,
        now: 1000 + STUCK_HINT_MS,
        expected,
      }),
    ).toEqual(expected);

    expect(
      resolveStuckHint({
        mode: 'practise',
        visibility: 'first',
        listening: true,
        lastPositionAt: 1000,
        now: 1000 + STUCK_HINT_MS + 500,
        expected,
      }),
    ).toEqual(expected);
  });

  it('returns null when showing everything, not listening, or in find mode', () => {
    expect(
      resolveStuckHint({
        mode: 'practise',
        visibility: 'show',
        listening: true,
        lastPositionAt: 0,
        now: 10000,
        expected,
      }),
    ).toBeNull();

    expect(
      resolveStuckHint({
        mode: 'find',
        visibility: 'hide',
        listening: true,
        lastPositionAt: 0,
        now: 10000,
        expected,
      }),
    ).toBeNull();

    expect(
      resolveStuckHint({
        mode: 'practise',
        visibility: 'hide',
        listening: false,
        lastPositionAt: 0,
        now: 10000,
        expected,
      }),
    ).toBeNull();
  });
});
