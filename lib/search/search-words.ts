import 'server-only';
import { getSite } from '@/lib/content/site';
import { getVerse, search } from '@/lib/qf/content';
import { MAX_WORD_RESULTS_API, resolveWordMatches } from './qf-results';
import type { WordMatch } from './types';

/**
 * Searches Quran text via QF Search and replaces QF's mixed snippets with the site's own
 * translation (id 20) in one bounded server-side batch.
 */
export async function searchQuranWords(query: string, limit = MAX_WORD_RESULTS_API): Promise<WordMatch[]> {
  const { translationId } = getSite().quran;
  const raw = await search(query, { translationId });
  return resolveWordMatches(raw, (key) => getVerse(key, { translationId, attempts: 1 }), limit);
}
