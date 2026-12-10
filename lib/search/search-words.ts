import 'server-only';
import { getSite } from '@/lib/content/site';
import { getVerse, search } from '@/lib/qf/content';
import { MAX_WORD_RESULTS_API, type ResolvedWords, resolveWordMatches } from './qf-results';

/**
 * Searches Quran text via QF Search and replaces QF's mixed snippets with the site's own
 * translation (id 20) in one bounded server-side batch without downloading word-by-word data.
 */
export async function searchQuranWords(
  query: string,
  {
    limit = MAX_WORD_RESULTS_API,
    signal,
  }: { limit?: number | undefined; signal?: AbortSignal | undefined } = {},
): Promise<ResolvedWords> {
  const { translationId } = getSite().quran;
  const raw = await search(query, {
    translationId,
    ...(signal ? { signal } : {}),
  });
  return resolveWordMatches(
    raw,
    (key) =>
      getVerse(key, {
        translationId,
        words: false,
        attempts: 1,
        ...(signal ? { signal } : {}),
      }),
    { limit, signal },
  );
}
