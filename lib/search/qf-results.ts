import type { SearchResult } from '@/lib/qf/types';
import { getChapterMeta } from '@/lib/quran/chapters';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import type { WordMatch } from './types';

export const MAX_WORD_RESULTS_API = 10;

const AYAH_COUNTS = new Map(getChapterMeta().map((c) => [c.number, c.versesCount]));

/**
 * Keeps only real ayah matches with plain-text translations from QF Search, dropping chapter/juz
 * navigation hits (which we resolve locally) and malformed or out-of-range keys.
 */
export function filterAyahSearchResults(
  results: readonly SearchResult[],
  limit = MAX_WORD_RESULTS_API,
): WordMatch[] {
  const out: WordMatch[] = [];
  for (const item of results) {
    if (out.length >= limit) break;
    const text = item.text?.trim() ?? '';
    if (text === '') continue;
    const parts = item.key.split(':');
    if (parts.length !== 2) continue;
    const surah = parseRouteInt(parts[0] ?? '', 1, SURAH_COUNT);
    if (surah === null) continue;
    const maxAyah = AYAH_COUNTS.get(surah) ?? 0;
    const ayah = parseRouteInt(parts[1] ?? '', 1, maxAyah);
    if (ayah === null) continue;
    out.push({ key: `${surah}:${ayah}`, surah, ayah, text });
  }
  return out;
}
