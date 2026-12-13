import 'server-only';
import { getAmbientContent, getSurahSeconds } from '../content/ambient.ts';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSite } from '../content/site.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getChapters } from '../qf/content.ts';
import { ambientScenes, toReaderImage } from '../reader/ambient-scenes.ts';
import { getShownReciters } from '../reader/load-reciters.ts';
import type { AmbientPageData, CardPainting } from './types.ts';

/** A painting's small version; the content check makes sure there is one. */
function cardPainting(key: string): CardPainting {
  const image = getImage(key);
  return { src: image.card ?? image.src, focal: image.focal ?? null };
}

/** Everything /ambient draws; a failure at Quran Foundation throws, and the page's error state answers it. */
export async function loadAmbientPage(): Promise<AmbientPageData> {
  const { quran } = getSite();
  const [chapters, reciters, stories] = await Promise.all([
    getChapters(),
    getShownReciters(),
    getSurahStories(),
  ]);
  const { suggested, shelves } = getAmbientContent();
  const order = getRevelationOrder();
  const journey = getJourneyChapters();
  const storyOf = new Map(stories.map((story) => [story.number, story]));
  // The surah's own painting, as the reader picks it.
  const paintingOf = (n: number) => {
    const story = storyOf.get(n);
    const era = journey.find((c) => c.id === story?.chapter) ?? journey[0];
    return story?.image ?? era?.scene ?? '';
  };
  const keys = [...new Set(chapters.map((c) => paintingOf(c.number)))];

  return {
    surahs: chapters.map((c) => ({
      number: c.number,
      name: c.nameSimple,
      nameArabic: c.nameArabic,
      meaning: c.nameTranslated,
      versesCount: c.versesCount,
      place: c.revelationPlace,
      revealed: order.indexOf(c.number) + 1,
      seconds: getSurahSeconds(c.number),
      image: keys.indexOf(paintingOf(c.number)),
    })),
    images: keys.map(toReaderImage),
    cards: keys.map(cardPainting),
    suggested,
    shelves: shelves.map(({ image, ...shelf }) => ({ ...shelf, painting: cardPainting(image) })),
    revelationOrder: order,
    reciters,
    defaultReciterId: quran.defaultReciterId,
    calmReciterIds: quran.calmReciters,
    scenes: ambientScenes(),
    dayScenes: quran.ambientDayScenes,
    translations: quran.translations,
    defaultTranslationId: quran.translationId,
  };
}
