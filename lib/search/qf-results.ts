import { mapLimit } from '@/lib/async/map-limit';
import { QfError } from '@/lib/qf/errors';
import type { SearchResult } from '@/lib/qf/types';
import { getChapterMeta } from '@/lib/quran/chapters';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import type { WordMatch } from './types';

export const MAX_WORD_RESULTS_API = 10;
const MAX_SURAH_NAV_HITS = 3;
const VERSE_FETCH_CONCURRENCY = 5;
const HYDRATE_ATTEMPTS = 2;

const AYAH_COUNTS = new Map(getChapterMeta().map((c) => [c.number, c.versesCount]));

export interface AyahKey {
  key: string;
  surah: number;
  ayah: number;
}

export interface ResolvedWords {
  matches: WordMatch[];
  /** Surah numbers returned by QF's navigation list, used as fallback rows when local matching found none. */
  surahs: number[];
  /** True when at least one matched verse failed hydration after retry; callers must not cache partial results. */
  partial: boolean;
}

/** Extracts up to `limit` canonical surah numbers from QF Search's navigation hits. */
export function extractSurahNavHits(results: readonly SearchResult[], limit = MAX_SURAH_NAV_HITS): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of results) {
    if (out.length >= limit) break;
    if (item.type !== 'surah' && item.type !== 'chapter') continue;
    const surah = parseRouteInt(item.key, 1, SURAH_COUNT);
    if (surah === null || seen.has(surah)) continue;
    seen.add(surah);
    out.push(surah);
  }
  return out;
}

/**
 * Extracts up to `limit` valid, non-transliteration ayah keys from QF Search results, dropping
 * chapter/juz navigation hits, transliteration-only matches and out-of-range keys.
 */
export function extractAyahSearchKeys(
  results: readonly SearchResult[],
  limit = MAX_WORD_RESULTS_API,
): AyahKey[] {
  const out: AyahKey[] = [];
  const seen = new Set<string>();
  for (const item of results) {
    if (out.length >= limit) break;
    if (item.isTransliteration === true) continue;
    const parts = item.key.split(':');
    if (parts.length !== 2) continue;
    const surah = parseRouteInt(parts[0] ?? '', 1, SURAH_COUNT);
    if (surah === null) continue;
    const maxAyah = AYAH_COUNTS.get(surah) ?? 0;
    const ayah = parseRouteInt(parts[1] ?? '', 1, maxAyah);
    if (ayah === null) continue;
    const canonical = `${surah}:${ayah}`;
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    out.push({ key: canonical, surah, ayah });
  }
  return out;
}

/**
 * Resolves each matched ayah key to the site's own translation via `fetchVerse` in one bounded
 * server-side batch, retrying a failed hydration once before dropping it and stopping early if
 * `signal` is aborted. QF Search's `item.name` mixes translations and transliteration, so it is
 * never shown directly.
 */
export async function resolveWordMatches(
  results: readonly SearchResult[],
  fetchVerse: (key: string) => Promise<{ translation?: string | null | undefined }>,
  {
    limit = MAX_WORD_RESULTS_API,
    signal,
  }: { limit?: number | undefined; signal?: AbortSignal | undefined } = {},
): Promise<ResolvedWords> {
  const surahs = extractSurahNavHits(results);
  const keys = extractAyahSearchKeys(results, limit);
  if (keys.length === 0) return { matches: [], surahs, partial: false };

  let firstQfError: QfError | null = null;
  let qfFailures = 0;

  const fetched = await mapLimit(keys, VERSE_FETCH_CONCURRENCY, async (entry) => {
    for (let attempt = 0; attempt < HYDRATE_ATTEMPTS; attempt++) {
      if (signal?.aborted) {
        qfFailures++;
        if (firstQfError === null) firstQfError = new QfError('network', `/verses/by_key/${entry.key}`);
        return null;
      }
      try {
        const verse = await fetchVerse(entry.key);
        const text = verse.translation?.trim() ?? '';
        return text === '' ? null : { ...entry, text };
      } catch (error) {
        if (!(error instanceof QfError)) throw error;
        if (attempt + 1 < HYDRATE_ATTEMPTS && !signal?.aborted) continue;
        qfFailures++;
        if (firstQfError === null) firstQfError = error;
        return null;
      }
    }
    return null;
  });

  if (qfFailures === keys.length && firstQfError !== null) {
    throw firstQfError;
  }

  return {
    matches: fetched.filter((match): match is WordMatch => match !== null),
    surahs,
    partial: qfFailures > 0,
  };
}
