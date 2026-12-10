export interface ChapterSurahs {
  title: string;
  /** In revelation order. */
  surahs: readonly number[];
}

/** A chapter with the year it begins in, for the road's signs. */
export interface RoadChapter extends ChapterSurahs {
  /** The first of the chapter's years (`610` of `610–613`). */
  startYear: string;
}

/** The first year of a chapter's span as content writes it (`610–613`), or the year itself. */
export function startYear(years: string): string {
  return years.split('–')[0]?.trim() ?? years;
}

/** The title of the chapter holding the first unread surah of the revelation road; null when all are read. */
export function currentChapter(
  chapters: readonly ChapterSurahs[],
  read: Readonly<Record<number, string>>,
): string | null {
  return chapters.find((chapter) => chapter.surahs.some((surah) => !read[surah]))?.title ?? null;
}
