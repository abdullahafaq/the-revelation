import 'server-only';
import { cache } from 'react';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getJuzNames } from '../content/juz.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSurahStories, hasKnownStory } from '../content/surahs.ts';
import { getChapters } from '../qf/content.ts';
import { getChapterMeta, getJuzMeta } from './chapters.ts';
import { mergeJuzs, mergeSurahs, toIndexChapter } from './index-data.ts';
import type { QuranIndexData } from './index-types.ts';
import { loadJuzNames } from './load-juz-names.ts';

/**
 * Everything /quran draws. A failure fetching the chapter names throws (the route's error state
 * handles it); a failed juz name only leaves that juz without its Arabic name.
 */
export const loadQuranIndex = cache(async (): Promise<QuranIndexData> => {
  const [qf, stories, juzNames] = await Promise.all([getChapters(), getSurahStories(), loadJuzNames()]);
  const withStory = new Set(stories.filter(hasKnownStory).map((s) => s.number));
  const chapterOf = new Map(stories.map((s) => [s.number, s.chapter]));

  return {
    surahs: mergeSurahs({
      qf,
      meta: getChapterMeta(),
      revelationOrder: getRevelationOrder(),
      chapterOf,
      withStory,
    }),
    juzs: mergeJuzs(getJuzMeta(), getJuzNames(), juzNames),
    chapters: getJourneyChapters().map((chapter) => {
      const { src, width, height } = getImage(chapter.scene);
      return toIndexChapter(chapter, { src, width, height });
    }),
  };
});
