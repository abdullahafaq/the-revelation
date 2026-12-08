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

/** QF calls in flight at once. */
const VERSE_CONCURRENCY = 4;
/**
 * The names fail soft (D-036), so they get one attempt each and one budget for all 30: a slow QF
 * costs the cards their Arabic names, never a long first render. Normally 1 token + 1 chapters +
 * 30 verses = 32 subrequests, under the Workers free plan's 50.
 */
const NAME_ATTEMPTS = 1;
const NAMES_BUDGET_MS = 8000;

/** The promise's value, or null if it hasn't settled by the deadline. */
async function beforeDeadline<T>(promise: Promise<T>, deadline: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), Math.max(0, deadline - Date.now()));
  });
  try {
    return await Promise.race([promise, late]);
  } finally {
    clearTimeout(timer);
  }
}

async function loadJuzNames(): Promise<Map<number, string | null>> {
  const names = getJuzNames();
  const deadline = Date.now() + NAMES_BUDGET_MS;
  const resolved = await mapLimit(names, VERSE_CONCURRENCY, async (entry) => {
    if (Date.now() >= deadline) {
      console.warn(`juz ${entry.juz}: skipped, out of time`);
      return null;
    }
    try {
      const verse = await beforeDeadline(getVerse(entry.nameFrom, { attempts: NAME_ATTEMPTS }), deadline);
      if (verse === null) {
        console.warn(`juz ${entry.juz}: ${entry.nameFrom} took too long`);
        return null;
      }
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
      const { src, width, height } = getImage(chapter.scene);
      return toIndexChapter(chapter, { src, width, height });
    }),
  };
});
