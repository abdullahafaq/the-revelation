import type { Chapter, SurahStory } from '../content/schemas.ts';

/**
 * The chapter of each surah on the revelation road. A surah without a story file yet stays with its
 * neighbour, so each chapter is still one run.
 */
export function chapterOfSurahs(
  order: readonly number[],
  stories: readonly Pick<SurahStory, 'number' | 'chapter'>[],
  chapters: readonly Pick<Chapter, 'id'>[],
): Map<number, number> {
  const storyChapter = new Map(stories.map((story) => [story.number, story.chapter]));
  const chapterOf = new Map<number, number>();
  let last = chapters[0]?.id ?? 1;
  for (const n of order) {
    last = storyChapter.get(n) ?? last;
    chapterOf.set(n, last);
  }
  return chapterOf;
}
