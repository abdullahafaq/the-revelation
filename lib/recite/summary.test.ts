import { describe, expect, it } from 'vitest';
import {
  buildPracticeSummary,
  formatCleanStatLabel,
  formatSessionDuration,
  formatSlipReason,
  formatSummaryTitle,
} from './summary.ts';

const TEST_COPY: Record<string, string> = {
  summaryCleanTitle: 'Clean run',
  summaryOutcome: '{clean} of {total} verses clean',
  summaryOutcomeOne: '1 of {total} verses clean',
  summaryOutcomeSingle: '1 clean verse',
  summaryStatClean: 'Clean verses',
  summaryStatCleanOne: 'Clean verse',
  slipWrongWord: 'a different word',
  slipOmittedWord: 'missed a word',
  slipAddedWord: 'an extra word',
  slipSkippedPassage: 'skipped',
  slipOther: 'needs review',
};

describe('buildPracticeSummary', () => {
  it('computes clean verses, review details, elapsed time, furthest ayah, and slip range', () => {
    const summary = buildPracticeSummary({
      passage: { surah: 67, fromAyah: 1, toAyah: 15 },
      recitedAyahs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      unresolvedSlipAyahs: [9, 4, 9],
      slips: [
        { id: 's1', errorClass: 'omitted_word', location: { surah: 67, ayah: 4, word: 3 } },
        { id: 's2', errorClass: 'wrong_word', location: { surah: 67, ayah: 9, word: 2 } },
      ],
      elapsedSeconds: 134,
    });

    expect(summary.totalAyahs).toBe(15);
    expect(summary.recitedCount).toBe(15);
    expect(summary.cleanCount).toBe(13);
    expect(summary.reviewAyahs).toEqual([4, 9]);
    expect(summary.reviewDetails).toEqual([
      { ayah: 4, errorClass: 'omitted_word' },
      { ayah: 9, errorClass: 'wrong_word' },
    ]);
    expect(summary.elapsedSeconds).toBe(134);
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

describe('summary wording and plurals', () => {
  it('uses Clean run when all recited verses had no slips', () => {
    const summary = buildPracticeSummary({
      passage: { surah: 112, fromAyah: 1, toAyah: 4 },
      recitedAyahs: [1, 2, 3, 4],
      unresolvedSlipAyahs: [],
    });
    expect(formatSummaryTitle(summary, TEST_COPY)).toBe('Clean run');
  });

  it('uses singular and plural outcomes correctly', () => {
    const many = buildPracticeSummary({
      passage: { surah: 67, fromAyah: 1, toAyah: 30 },
      recitedAyahs: Array.from({ length: 30 }, (_, i) => i + 1),
      unresolvedSlipAyahs: [4, 9],
    });
    expect(formatSummaryTitle(many, TEST_COPY)).toBe('28 of 30 verses clean');
    expect(formatCleanStatLabel(28, TEST_COPY)).toBe('Clean verses');

    const oneOfMany = buildPracticeSummary({
      passage: { surah: 67, fromAyah: 1, toAyah: 5 },
      recitedAyahs: [1, 2],
      unresolvedSlipAyahs: [2],
    });
    expect(formatSummaryTitle(oneOfMany, TEST_COPY)).toBe('1 of 5 verses clean');
    expect(formatCleanStatLabel(1, TEST_COPY)).toBe('Clean verse');
  });

  it('maps slip classes to plain English', () => {
    expect(formatSlipReason('omitted_word', TEST_COPY)).toBe('missed a word');
    expect(formatSlipReason('wrong_word', TEST_COPY)).toBe('a different word');
    expect(formatSlipReason('added_word', TEST_COPY)).toBe('an extra word');
    expect(formatSlipReason('skipped_passage', TEST_COPY)).toBe('skipped');
    expect(formatSlipReason('unknown', TEST_COPY)).toBe('needs review');
  });

  it('formats elapsed duration as M:SS', () => {
    expect(formatSessionDuration(0)).toBe('0:00');
    expect(formatSessionDuration(45)).toBe('0:45');
    expect(formatSessionDuration(134)).toBe('2:14');
  });
});
