import type { CheckerEvent, PositionEvent } from '@tilawa/core';
import { describe, expect, it } from 'vitest';
import { initialReciteState, reduceReciteEvent, resolveHighlight, wordKey } from './state.ts';

function posEvent(overrides: Partial<PositionEvent> = {}): PositionEvent {
  return {
    type: 'position',
    v: 1,
    timeMs: 1000,
    referenceVersion: 'ref-v3',
    expected: null,
    observed: [],
    state: 'acquiring',
    ...overrides,
  };
}

function checkerEvent(overrides: Partial<CheckerEvent> = {}): CheckerEvent {
  return {
    type: 'checker',
    v: 1,
    id: 'err-1',
    timeMs: 1200,
    state: 'suspected',
    errorClass: 'wrong_word',
    location: { surah: 112, ayah: 2, word: 2 },
    confidence: 0.9,
    ...overrides,
  };
}

describe('reduceReciteEvent — position transitions', () => {
  it('handles acquiring → locked → ambiguous → lost', () => {
    let state = initialReciteState();
    expect(state.trackerState).toBe('acquiring');
    expect(state.activeWord).toBeNull();

    // Locked on 93:3 word 2
    state = reduceReciteEvent(
      state,
      posEvent({
        state: 'locked',
        timeMs: 2000,
        observed: [
          {
            word: { surah: 93, ayah: 3, word: 2 },
            span: {
              start: { surah: 93, ayah: 3, word: 1 },
              end: { surah: 93, ayah: 3, word: 2 },
            },
            confidence: 0.95,
            cost: 0,
            per: 0,
          },
        ],
        expected: { surah: 93, ayah: 3, word: 3 },
      }),
    );

    expect(state.trackerState).toBe('locked');
    expect(state.activeWord).toEqual({ surah: 93, ayah: 3, word: 2 });
    expect(state.expectedWord).toEqual({ surah: 93, ayah: 3, word: 3 });
    expect(state.clearedWords.has(wordKey({ surah: 93, ayah: 3, word: 1 }))).toBe(true);
    expect(state.clearedWords.has(wordKey({ surah: 93, ayah: 3, word: 2 }))).toBe(true);
    expect(state.recitedAyahs.has(3)).toBe(true);

    // Ambiguous with duplicate ayah hypotheses deduplicated
    state = reduceReciteEvent(
      state,
      posEvent({
        state: 'ambiguous',
        timeMs: 3000,
        hypotheses: [
          {
            word: { surah: 55, ayah: 13, word: 1 },
            span: { start: { surah: 55, ayah: 13, word: 1 }, end: { surah: 55, ayah: 13, word: 2 } },
            confidence: 0.7,
            cost: 0.1,
            per: 0.05,
          },
          {
            word: { surah: 55, ayah: 13, word: 2 },
            span: { start: { surah: 55, ayah: 13, word: 1 }, end: { surah: 55, ayah: 13, word: 2 } },
            confidence: 0.65,
            cost: 0.1,
            per: 0.05,
          },
          {
            word: { surah: 55, ayah: 16, word: 1 },
            span: { start: { surah: 55, ayah: 16, word: 1 }, end: { surah: 55, ayah: 16, word: 2 } },
            confidence: 0.6,
            cost: 0.1,
            per: 0.05,
          },
        ],
      }),
    );

    expect(state.trackerState).toBe('ambiguous');
    expect(state.hypotheses).toHaveLength(2);
    expect(state.hypotheses.map((h) => h.ayah)).toEqual([13, 16]);

    // Lost clears hypotheses
    state = reduceReciteEvent(state, posEvent({ state: 'lost', timeMs: 4000 }));
    expect(state.trackerState).toBe('lost');
    expect(state.hypotheses).toHaveLength(0);
  });

  it('removes withdrawn words from clearedWords', () => {
    let state = initialReciteState();
    state = reduceReciteEvent(
      state,
      posEvent({
        state: 'locked',
        observed: [
          {
            word: { surah: 1, ayah: 1, word: 2 },
            span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 1, word: 2 } },
            confidence: 0.9,
            cost: 0,
            per: 0,
          },
        ],
      }),
    );
    expect(state.clearedWords.has(wordKey({ surah: 1, ayah: 1, word: 1 }))).toBe(true);

    state = reduceReciteEvent(
      state,
      posEvent({
        state: 'locked',
        withdrawn: [{ surah: 1, ayah: 1, word: 1 }],
        observed: [
          {
            word: { surah: 1, ayah: 2, word: 1 },
            span: { start: { surah: 1, ayah: 2, word: 1 }, end: { surah: 1, ayah: 2, word: 1 } },
            confidence: 0.9,
            cost: 0,
            per: 0,
          },
        ],
      }),
    );
    expect(state.clearedWords.has(wordKey({ surah: 1, ayah: 1, word: 1 }))).toBe(false);
  });
});

describe('reduceReciteEvent — checker slip marking', () => {
  it('ignores suspected and uncertain, marks only confirmed, and clears on resolved', () => {
    let state = initialReciteState();
    const loc = { surah: 112, ayah: 2, word: 2 };

    // Suspected must never be marked
    state = reduceReciteEvent(state, checkerEvent({ id: 's1', state: 'suspected', location: loc }));
    expect(state.slipsByWord.size).toBe(0);
    expect(state.unresolvedSlipAyahs.size).toBe(0);

    // Uncertain must never be marked
    state = reduceReciteEvent(state, checkerEvent({ id: 's1', state: 'uncertain', location: loc }));
    expect(state.slipsByWord.size).toBe(0);

    // Confirmed marks the slip
    state = reduceReciteEvent(state, checkerEvent({ id: 's1', state: 'confirmed', location: loc }));
    expect(state.slipsByWord.get(wordKey(loc))?.id).toBe('s1');
    expect(state.unresolvedSlipAyahs.has(2)).toBe(true);

    // Resolved clears the slip
    state = reduceReciteEvent(state, checkerEvent({ id: 's1', state: 'resolved', location: loc }));
    expect(state.slipsByWord.size).toBe(0);
    expect(state.unresolvedSlipAyahs.size).toBe(0);
  });

  it('tracks skipped_passage only when confirmed and clears when resolved', () => {
    let state = initialReciteState();
    const loc = { surah: 67, ayah: 7, word: 1 };

    state = reduceReciteEvent(
      state,
      checkerEvent({ id: 'skip-1', state: 'suspected', errorClass: 'skipped_passage', location: loc }),
    );
    expect(state.skippedAyah).toBeNull();

    state = reduceReciteEvent(
      state,
      checkerEvent({ id: 'skip-1', state: 'confirmed', errorClass: 'skipped_passage', location: loc }),
    );
    expect(state.skippedAyah).toBe(7);

    state = reduceReciteEvent(
      state,
      checkerEvent({ id: 'skip-1', state: 'resolved', errorClass: 'skipped_passage', location: loc }),
    );
    expect(state.skippedAyah).toBeNull();
  });
});

describe('resolveHighlight', () => {
  it('highlights the word when counts match and index is in range', () => {
    expect(resolveHighlight(4, 2, 4)).toEqual({ kind: 'word', position: 2 });
    expect(resolveHighlight(4, 4)).toEqual({ kind: 'word', position: 4 });
  });

  it('falls back to whole-verse highlight when word counts differ or index is out of bounds', () => {
    expect(resolveHighlight(4, 2, 5)).toEqual({ kind: 'verse' });
    expect(resolveHighlight(4, 5)).toEqual({ kind: 'verse' });
    expect(resolveHighlight(4, 0)).toEqual({ kind: 'verse' });
  });

  it('returns none when targetWord is null', () => {
    expect(resolveHighlight(4, null)).toEqual({ kind: 'none' });
  });
});
