import 'server-only';
import { cache } from 'react';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSite, isReciterShown } from '../content/site.ts';
import { getStoryParts } from '../content/story.ts';
import { getStoryStage } from '../content/story-stage.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getChapterReciters, getChapters, getVerseRange } from '../qf/content.ts';
import type { Verse } from '../qf/types.ts';
import { buildStoryData, storyVerseKeys } from './build-data.ts';
import type { StoryData } from './types.ts';

/** QF calls in flight at once while loading the passages. */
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
 * The page's data: QF's surah names, every passage the story shows (once each) and the reciters
 * the reader offers. A QfError from any call is left to throw, so a failed first render is an
 * uncached error page, never a cached story with an empty ayah (D-031, D-037).
 */
export const loadStory = cache(async (): Promise<StoryData> => {
  const parts = getStoryParts();
  const { translationId, defaultReciterId } = getSite().quran;
  const [qf, reciters, stories, ayahs] = await Promise.all([
    getChapters(),
    getChapterReciters(),
    getSurahStories(),
    loadAyahs(storyVerseKeys(parts), translationId),
  ]);
  return buildStoryData({
    parts,
    stage: [...getStoryStage()],
    chapters: [...getJourneyChapters()],
    stories,
    qf,
    ayahs,
    order: [...getRevelationOrder()],
    images: getImage,
    reciters: { defaultId: defaultReciterId, shownIds: reciters.map((r) => r.id).filter(isReciterShown) },
  });
});
