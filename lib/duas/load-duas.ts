import 'server-only';
import { cache } from 'react';
import { getDuas } from '../content/duas.ts';
import { getSite } from '../content/site.ts';
import { getChapters, getVerseRange } from '../qf/content.ts';
import type { Verse } from '../qf/types.ts';
import { buildDuas, duaVerseKeys } from './build-duas.ts';
import type { DuasData } from './types.ts';

/** QF calls in flight at once while loading the duas' ayahs. */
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
 * Every dua's ayahs and the surah names from QF. A QfError from any call is left to throw, so a
 * failed first render is an uncached error page, never a cached /duas with a dua missing (D-031, D-037).
 */
export const loadDuas = cache(async (): Promise<DuasData> => {
  const duas = getDuas();
  const [qf, ayahs] = await Promise.all([
    getChapters(),
    loadAyahs(duaVerseKeys(duas), getSite().quran.translationId),
  ]);
  return buildDuas({ duas, qf, ayahs });
});
