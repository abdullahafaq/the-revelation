import 'server-only';
import { cache } from 'react';
import { mapLimit } from '../async/map-limit.ts';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getJuzNames } from '../content/juz.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getChapters, getVerse } from '../qf/content.ts';
import { QfError } from '../qf/errors.ts';
import { getChapterMeta, getJuzMeta } from './chapters.ts';
import { juzNameFromWords, mergeJuzs, mergeSurahs, toIndexChapter } from './index-data.ts';
import type { QuranIndexData } from './index-types.ts';

/** QF calls in flight at once; 1 token + 1 chapters + 30 verses stays under the Workers 50-subrequest limit. */
const VERSE_CONCURRENCY = 4;

async function loadJuzNames(): Promise<Map<number, string | null>> {
  const names = getJuzNames();
  const resolved = await mapLimit(names, VERSE_CONCURRENCY, async (entry) => {
    try {
      const verse = await getVerse(entry.nameFrom);
      const name = juzNameFromWords(verse.words, entry);
      if (name === null) console.warn(`juz ${entry.juz}: word ${entry.word} missing in ${entry.nameFrom}`);
      return name;
    } catch (error) {
      const reason = error instanceof QfError ? error.kind : 'unexpected error';
      console.warn(`juz ${entry.juz}: could not fetch ${entry.nameFrom} (${reason})`);
      return null;
    }
  });
  return new Map(names.map((entry, i) => [entry.juz, resolved[i] ?? null]));
}

/**
 * Everything /quran draws. A failure fetching the chapter names throws (the route's error state
 * handles it); a failed juz name only leaves that juz without its Arabic name.
 */
export const loadQuranIndex = cache(async (): Promise<QuranIndexData> => {
  const [qf, stories, juzNames] = await Promise.all([getChapters(), getSurahStories(), loadJuzNames()]);
  const withStory = new Set(stories.filter((s) => s.behind.length > 0).map((s) => s.number));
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
      const { src, alt, width, height } = getImage(chapter.scene);
      return toIndexChapter(chapter, { src, alt, width, height });
    }),
  };
});
