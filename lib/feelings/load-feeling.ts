import 'server-only';
import { cache } from 'react';
import { getFeelings } from '../content/feelings.ts';
import { getSite } from '../content/site.ts';
import { getChapters, getVerseRange } from '../qf/content.ts';
import type { Verse } from '../qf/types.ts';
import { buildFeeling, feelingVerseKeys } from './build-feeling.ts';
import type { FeelingView } from './types.ts';

/** QF calls in flight at once while loading a feeling's ayahs. */
const CONCURRENCY = 4;

async function loadAyahs(keys: readonly string[], translationId: number): Promise<Map<string, Verse[]>> {
  const ayahs = new Map<string, Verse[]>();
  for (let i = 0; i < keys.length; i += CONCURRENCY) {
    const batch = keys.slice(i, i + CONCURRENCY);
    const loaded = await Promise.all(batch.map((key) => getVerseRange(key, { translationId })));
    batch.forEach((key, j) => {
      ayahs.set(key, loaded[j] ?? []);
    });
  }
  return ayahs;
}

/**
 * One feeling's ayahs and the dua from QF, or null for a slug that isn't listed. A QfError from
 * any call is left to throw, so a failed first render is an uncached error page, never a cached
 * feeling with a missing ayah (D-031, D-037).
 */
export const loadFeeling = cache(async (slug: string): Promise<FeelingView | null> => {
  const feeling = (await getFeelings()).find((f) => f.slug === slug);
  if (!feeling) return null;
  const [qf, ayahs] = await Promise.all([
    getChapters(),
    loadAyahs(feelingVerseKeys(feeling), getSite().quran.translationId),
  ]);
  return buildFeeling({ feeling, qf, ayahs });
});
