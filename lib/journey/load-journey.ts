import 'server-only';
import { cache } from 'react';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getChapters } from '../qf/content.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { buildJourneyData } from './build-data.ts';
import type { JourneyData } from './types.ts';

/**
 * The page's data: one QF call for the surah names, the rest from our content and meta.json. A
 * QfError is left to throw, so a failed first render is an uncached error page (D-031, D-037).
 */
export const loadJourney = cache(async (): Promise<JourneyData> => {
  const [qf, stories] = await Promise.all([getChapters(), getSurahStories()]);
  return buildJourneyData({
    qf,
    stories,
    chapters: [...getJourneyChapters()],
    order: [...getRevelationOrder()],
    meta: getChapterMeta(),
    juzs: [...getJuzMeta()],
    images: getImage,
  });
});
