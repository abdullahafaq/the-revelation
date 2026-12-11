import 'server-only';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSite } from '../content/site.ts';
import { getSurahStory } from '../content/surahs.ts';
import { getChapters, getVerse } from '../qf/content.ts';
import type { Verse } from '../qf/types.ts';
import type { MomentData } from '../reader/types.ts';

/**
 * One surah's story presentation for Recite's mushaf (D-124): the same fields the reader gives the
 * Moment, plus its highlighted ayah from QF by key (rule 2). Null when the surah has no Moment.
 */
export async function loadStoryMoment(
  n: number,
): Promise<{ data: MomentData; highlight: Verse | null } | null> {
  const [chapters, story] = await Promise.all([getChapters(), getSurahStory(n)]);
  const chapter = chapters.find((c) => c.number === n);
  if (!chapter || !story?.moment) return null;
  const journey = getJourneyChapters();
  const era = journey.find((c) => c.id === story.chapter) ?? journey[0];
  const image = getImage(story.image ?? era?.scene ?? '');
  const revealed = getRevelationOrder().indexOf(n) + 1;
  const highlight = await getVerse(story.moment.highlight, {
    translationId: getSite().quran.translationId,
  }).catch(() => null);
  return {
    data: {
      surah: {
        name: chapter.nameSimple,
        meaning: chapter.nameTranslated,
        versesCount: chapter.versesCount,
        place: chapter.revelationPlace,
        revealed,
      },
      story: {
        behind: story.behind.map((p) => ({ text: p.text, source: p.source, verses: p.verses ?? null })),
        moment: {
          place: story.moment.place,
          year: story.moment.year,
          stage: story.moment.stage,
          happening: story.moment.happening,
          known: story.moment.known,
          highlight: story.moment.highlight,
          listen: story.moment.listen,
        },
      },
      image: {
        src: image.src,
        portrait: image.portrait ?? null,
        width: image.width,
        height: image.height,
        alt: image.alt,
        focal: image.focal ?? null,
        base: image.base ?? null,
      },
    },
    highlight,
  };
}
