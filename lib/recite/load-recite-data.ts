import 'server-only';
import { cache } from 'react';
import { copyGroup } from '../content/copy.ts';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getChapters } from '../qf/content.ts';
import type { ReaderImage } from '../reader/types.ts';
import { ordinal } from '../text/ordinal.ts';
import { loadReciteWaitItems } from './load-wait-items.ts';
import type { RecitePageData, ReciteSurahMeta } from './types.ts';

const DEFAULT_RECITE_SCENE = 'scene.quba-morning';
const PRACTISE_CARD_SCENE = 'scene.safa-sunrise';
const MUSHAF_CARD_SCENE = 'scene.madinah-golden';

function toImage(key: string): ReaderImage {
  const image = getImage(key);
  return {
    src: image.src,
    portrait: image.portrait ?? null,
    width: image.width,
    height: image.height,
    alt: image.alt,
    focal: image.focal ?? null,
    base: image.base ?? null,
  };
}

/**
 * Loads the static surah metadata and story strips for `/recite`.
 * Never includes Quran text (CLAUDE.md rule 2): Arabic verses come from `/api/verses/{surah}/{page}`.
 */
export const loadReciteData = cache(async (): Promise<RecitePageData> => {
  const [chapters, stories, waitItems] = await Promise.all([
    getChapters(),
    getSurahStories(),
    loadReciteWaitItems(),
  ]);
  const journey = getJourneyChapters();
  const eraById = new Map(journey.map((c) => [c.id, c]));
  const storyByNumber = new Map(stories.map((s) => [s.number, s]));
  const order = getRevelationOrder();
  const revealedAt = new Map(order.map((s, i) => [s, i + 1]));
  const defaultEra = journey[0];

  const surahs: ReciteSurahMeta[] = chapters.map((chapter) => {
    const story = storyByNumber.get(chapter.number);
    const era = (story ? eraById.get(story.chapter) : undefined) ?? defaultEra;
    const rev = revealedAt.get(chapter.number) ?? chapter.revelationOrder;
    const imageKey = story?.image ?? era?.scene ?? DEFAULT_RECITE_SCENE;
    return {
      number: chapter.number,
      name: chapter.nameSimple,
      nameArabic: chapter.nameArabic,
      meaning: chapter.nameTranslated,
      versesCount: chapter.versesCount,
      place: chapter.revelationPlace,
      revealed: rev,
      ordinal: ordinal(rev),
      year: story?.moment?.year ?? era?.years ?? null,
      stage: story?.moment?.stage ?? era?.title ?? null,
      line: story?.line ?? null,
      behindFirst: story?.behind?.[0]?.text ?? null,
      image: toImage(imageKey),
    };
  });

  return {
    surahs,
    defaultScene: toImage(DEFAULT_RECITE_SCENE),
    practiseScene: toImage(PRACTISE_CARD_SCENE),
    mushafScene: toImage(MUSHAF_CARD_SCENE),
    copy: copyGroup('recite'),
    waitItems,
    waitCopy: copyGroup('reciteWait'),
  };
});
