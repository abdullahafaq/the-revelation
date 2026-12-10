import 'server-only';
import { cache } from 'react';
import { getDuas } from '../content/duas.ts';
import { getSite } from '../content/site.ts';
import { getChapters, getVersesPage } from '../qf/content.ts';
import { QfError } from '../qf/errors.ts';
import type { Verse } from '../qf/types.ts';
import { buildDuas, duaVerseKeys } from './build-duas.ts';
import type { DuasData } from './types.ts';
import { cutRange, pageId, pagesFor } from './verse-pages.ts';

/** QF calls in flight at once while loading the duas' ayahs. */
const CONCURRENCY = 4;

/**
 * Each surah page the duas need, fetched once, then every dua cut from them: duas in the same
 * surah and page (Al-Baqarah has five) cost one call, not one each.
 */
async function loadAyahs(keys: readonly string[], translationId: number): Promise<Map<string, Verse[]>> {
  const needed = pagesFor(keys);
  const pages = new Map<string, Verse[]>();
  for (let i = 0; i < needed.length; i += CONCURRENCY) {
    const batch = needed.slice(i, i + CONCURRENCY);
    const loaded = await Promise.all(
      batch.map((p) => getVersesPage(p.surah, { page: p.page, translationId })),
    );
    batch.forEach((p, j) => {
      pages.set(pageId(p), loaded[j]?.verses ?? []);
    });
  }
  const ayahs = new Map<string, Verse[]>();
  for (const key of keys) {
    const verses = cutRange(key, pages);
    if (!verses)
      throw new QfError('parse', `verses/by_chapter for ${key}`, undefined, 'ayahs missing from the range');
    ayahs.set(key, verses);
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
