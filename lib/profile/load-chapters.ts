import { getChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getSurahStories } from '../content/surahs.ts';
import { chapterOfSurahs } from '../journey/chapter-of.ts';
import { type RoadChapter, startYear } from './chapter.ts';

/** Each road chapter's title and its surahs in revelation order, for the hero's "You're in ..." line. */
export async function loadChapterSurahs(): Promise<RoadChapter[]> {
  const chapters = getChapters();
  const order = getRevelationOrder();
  const chapterOf = chapterOfSurahs(order, await getSurahStories(), chapters);
  return chapters.map((chapter) => ({
    title: chapter.title,
    startYear: startYear(chapter.years),
    surahs: order.filter((surah) => chapterOf.get(surah) === chapter.id),
  }));
}
