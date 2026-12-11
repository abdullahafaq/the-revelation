import { fill } from '../text/template.ts';
import type { ConfirmedSlip, PracticePassage, PracticeSummary, ReviewVerseDetail } from './types.ts';

export interface SummaryInput {
  passage: PracticePassage;
  recitedAyahs: Iterable<number>;
  unresolvedSlipAyahs: Iterable<number>;
  slips?: Iterable<ConfirmedSlip> | undefined;
  elapsedSeconds?: number | undefined;
}

/**
 * Computes the end-of-session hifz summary for a practised passage.
 * Only ayahs inside `[fromAyah, toAyah]` are counted.
 */
export function buildPracticeSummary({
  passage,
  recitedAyahs,
  unresolvedSlipAyahs,
  slips,
  elapsedSeconds = 0,
}: SummaryInput): PracticeSummary {
  const { surah, fromAyah, toAyah } = passage;
  const totalAyahs = Math.max(1, toAyah - fromAyah + 1);

  const inRangeRecited = new Set<number>();
  for (const ayah of recitedAyahs) {
    if (ayah >= fromAyah && ayah <= toAyah) {
      inRangeRecited.add(ayah);
    }
  }

  const errorByAyah = new Map<number, string>();
  if (slips) {
    for (const slip of slips) {
      const a = slip.location.ayah;
      if (a >= fromAyah && a <= toAyah && !errorByAyah.has(a)) {
        errorByAyah.set(a, slip.errorClass);
      }
    }
  }

  const reviewSet = new Set<number>();
  for (const ayah of unresolvedSlipAyahs) {
    if (ayah >= fromAyah && ayah <= toAyah) {
      reviewSet.add(ayah);
    }
  }

  const reviewAyahs = [...reviewSet].sort((a, b) => a - b);
  const reviewDetails: ReviewVerseDetail[] = reviewAyahs.map((ayah) => ({
    ayah,
    errorClass: errorByAyah.get(ayah) ?? 'wrong_word',
  }));

  let cleanCount = 0;
  for (const ayah of inRangeRecited) {
    if (!reviewSet.has(ayah)) cleanCount++;
  }

  let furthestAyah = fromAyah;
  for (const ayah of inRangeRecited) {
    if (ayah > furthestAyah) furthestAyah = ayah;
  }

  const firstSlip = reviewAyahs[0];
  const lastSlip = reviewAyahs.at(-1);
  const slipRange: PracticePassage | null =
    firstSlip !== undefined && lastSlip !== undefined
      ? { surah, fromAyah: firstSlip, toAyah: lastSlip }
      : null;

  return {
    surah,
    fromAyah,
    toAyah,
    totalAyahs,
    recitedCount: inRangeRecited.size,
    cleanCount,
    reviewAyahs,
    reviewDetails,
    elapsedSeconds: Math.max(0, Math.round(elapsedSeconds)),
    furthestAyah,
    cleanRun: reviewAyahs.length === 0 && inRangeRecited.size > 0,
    slipRange,
  };
}

/** Formats the Moment-style display title for a practice summary with correct plurals. */
export function formatSummaryTitle(summary: PracticeSummary, copy: Record<string, string>): string {
  if (summary.cleanRun) {
    return copy.summaryCleanTitle ?? 'Clean run';
  }
  if (summary.totalAyahs === 1 && summary.cleanCount === 1) {
    return copy.summaryOutcomeSingle ?? '1 clean verse';
  }
  if (summary.cleanCount === 1) {
    return fill(copy.summaryOutcomeOne ?? '1 of {total} verses clean', {
      total: summary.totalAyahs,
    });
  }
  return fill(copy.summaryOutcome ?? '{clean} of {total} verses clean', {
    clean: summary.cleanCount,
    total: summary.totalAyahs,
  });
}

/** Formats the label for the clean-verse stat block with correct singular/plural. */
export function formatCleanStatLabel(cleanCount: number, copy: Record<string, string>): string {
  return cleanCount === 1
    ? (copy.summaryStatCleanOne ?? 'Clean verse')
    : (copy.summaryStatClean ?? 'Clean verses');
}

/** Maps a Tilawa `errorClass` to plain-English wording for the review list. */
export function formatSlipReason(errorClass: string, copy: Record<string, string>): string {
  switch (errorClass) {
    case 'omitted_word':
      return copy.slipOmittedWord ?? 'missed a word';
    case 'wrong_word':
      return copy.slipWrongWord ?? 'a different word';
    case 'added_word':
      return copy.slipAddedWord ?? 'an extra word';
    case 'skipped_passage':
      return copy.slipSkippedPassage ?? 'skipped';
    default:
      return copy.slipOther ?? 'needs review';
  }
}

/** Formats elapsed session seconds as `M:SS` (e.g. `0:45`, `3:12`). */
export function formatSessionDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
