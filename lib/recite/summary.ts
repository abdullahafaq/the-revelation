import type { PracticePassage, PracticeSummary } from './types.ts';

export interface SummaryInput {
  passage: PracticePassage;
  recitedAyahs: Iterable<number>;
  unresolvedSlipAyahs: Iterable<number>;
}

/**
 * Computes the end-of-session hifz summary for a practised passage.
 * Only ayahs inside `[fromAyah, toAyah]` are counted.
 */
export function buildPracticeSummary({
  passage,
  recitedAyahs,
  unresolvedSlipAyahs,
}: SummaryInput): PracticeSummary {
  const { surah, fromAyah, toAyah } = passage;
  const totalAyahs = Math.max(1, toAyah - fromAyah + 1);

  const inRangeRecited = new Set<number>();
  for (const ayah of recitedAyahs) {
    if (ayah >= fromAyah && ayah <= toAyah) {
      inRangeRecited.add(ayah);
    }
  }

  const reviewSet = new Set<number>();
  for (const ayah of unresolvedSlipAyahs) {
    if (ayah >= fromAyah && ayah <= toAyah) {
      reviewSet.add(ayah);
    }
  }

  const reviewAyahs = [...reviewSet].sort((a, b) => a - b);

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
    furthestAyah,
    cleanRun: reviewAyahs.length === 0 && inRangeRecited.size > 0,
    slipRange,
  };
}
