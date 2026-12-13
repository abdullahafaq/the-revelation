import { SURAH_COUNT } from '@/lib/quran/verse-key';
import type { PracticePassage, ReciteMode } from './types.ts';

export interface ParsedReciteUrl {
  mode: ReciteMode;
  passage: PracticePassage | null;
}

function parsePositiveInt(raw: string | string[] | undefined): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

/**
 * Parses `/recite?mode=practise&surah=N&from=V&to=V` into a validated mode and passage.
 * Clamps surah to 1..114 and verse bounds to the surah's verse count.
 */
export function parseReciteParams(
  params: Record<string, string | string[] | undefined>,
  versesCountFor: (surah: number) => number | undefined,
): ParsedReciteUrl {
  const rawMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const mode: ReciteMode = rawMode === 'practise' ? 'practise' : 'find';

  const surah = parsePositiveInt(params.surah);
  if (surah === null || surah > SURAH_COUNT) {
    return { mode, passage: null };
  }

  const maxAyah = versesCountFor(surah);
  if (!maxAyah || maxAyah < 1) {
    return { mode, passage: null };
  }

  const rawFrom = parsePositiveInt(params.from);
  const rawTo = parsePositiveInt(params.to);

  const fromAyah = rawFrom !== null ? Math.min(maxAyah, Math.max(1, rawFrom)) : 1;
  const toAyah = rawTo !== null ? Math.min(maxAyah, Math.max(fromAyah, rawTo)) : maxAyah;

  return {
    mode: 'practise',
    passage: { surah, fromAyah, toAyah },
  };
}

/** Where a reopened session starts: the furthest ayah begun, since it may have been cut short. */
export function resumeAyah(passage: PracticePassage, recitedAyahs: Iterable<number>): number {
  let furthest = passage.fromAyah;
  for (const ayah of recitedAyahs) {
    if (ayah > furthest && ayah <= passage.toAyah) furthest = ayah;
  }
  return furthest;
}
