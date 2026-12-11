import { describe, expect, it } from 'vitest';
import { buildPracticeSummary } from './summary.ts';

describe('buildPracticeSummary', () => {
  it('computes clean verses, review ayahs, furthest ayah, and slip range', () => {
    const summary = buildPracticeSummary({
      passage: { surah: 67, fromAyah: 1, toAyah: 15 },
      recitedAyahs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      unresolvedSlipAyahs: [9, 4, 9],
    });

    expect(summary.totalAyahs).toBe(15);
    expect(summary.recitedCount).toBe(15);
    expect(summary.cleanCount).toBe(13);
    expect(summary.reviewAyahs).toEqual([4, 9]);
    expect(summary.furthestAyah).toBe(15);
    expect(summary.cleanRun).toBe(false);
    expect(summary.slipRange).toEqual({ surah: 67, fromAyah: 4, toAyah: 9 });
  });

  it('marks cleanRun true when recited ayahs have zero unresolved slips', () => {
    const summary = buildPracticeSummary({
      passage: { surah: 112, fromAyah: 1, toAyah: 4 },
      recitedAyahs: [1, 2, 3, 4],
      unresolvedSlipAyahs: [],
    });

    expect(summary.cleanCount).toBe(4);
    expect(summary.reviewAyahs).toEqual([]);
    expect(summary.cleanRun).toBe(true);
    expect(summary.slipRange).toBeNull();
  });

  it('ignores out-of-range ayahs', () => {
    const summary = buildPracticeSummary({
      passage: { surah: 67, fromAyah: 5, toAyah: 10 },
      recitedAyahs: [1, 5, 6, 12],
      unresolvedSlipAyahs: [2, 6, 11],
    });

    expect(summary.recitedCount).toBe(2);
    expect(summary.cleanCount).toBe(1);
    expect(summary.reviewAyahs).toEqual([6]);
    expect(summary.furthestAyah).toBe(6);
  });
});
