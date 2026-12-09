import 'server-only';
import { cache } from 'react';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getStretches } from '../content/stretches.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getToday } from '../content/today.ts';
import { getChapters } from '../qf/content.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { loadJuzNames } from '../quran/load-juz-names.ts';
import { buildJourneyData } from './build-data.ts';
import type { JourneyData } from './types.ts';

/**
 * The page's data: one QF call for the surah names, the juz names from QF's words (failing soft,
 * as on /quran, D-036), the rest from our content and meta.json. A QfError for the names is left to
 * throw, so a failed first render is an uncached error page (D-031, D-037).
 */
export const loadJourney = cache(async (): Promise<JourneyData> => {
  const [qf, stories, juzNames] = await Promise.all([getChapters(), getSurahStories(), loadJuzNames()]);
  return buildJourneyData({
    qf,
    stories,
    chapters: [...getJourneyChapters()],
    order: [...getRevelationOrder()],
    meta: getChapterMeta(),
    juzs: [...getJuzMeta()],
    stretches: [...getStretches()],
    juzNames,
    countdownDays: getToday().countdownDays,
    images: getImage,
  });
});
