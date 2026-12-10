import 'server-only';
import { cache } from 'react';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSite } from '../content/site.ts';
import { getTheyAsk } from '../content/they-ask.ts';
import { cutRange, pageId, pagesFor } from '../duas/verse-pages.ts';
import { getChapters, getVersesPage } from '../qf/content.ts';
import { QfError } from '../qf/errors.ts';
import type { Verse } from '../qf/types.ts';
import { buildTheyAsk, theyAskVerseKeys } from './build-they-ask.ts';
import type { TheyAskData } from './types.ts';

/** QF calls in flight at once while loading the ayahs for /they-ask. */
const CONCURRENCY = 4;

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
 * All They Ask You questions with their ayahs and surah names from QF. A QfError is left to throw
 * so a failed first render is an uncached error page rather than a cached page with gaps (D-031, D-037).
 */
export const loadTheyAsk = cache(async (): Promise<TheyAskData> => {
  const theyAsk = getTheyAsk();
  const [qf, ayahs] = await Promise.all([
    getChapters(),
    loadAyahs(theyAskVerseKeys(theyAsk), getSite().quran.translationId),
  ]);
  return buildTheyAsk({
    theyAsk,
    revelationOrder: getRevelationOrder(),
    qf,
    ayahs,
  });
});
