export interface ChapterSurahs {
  title: string;
  /** In revelation order. */
  surahs: readonly number[];
}

/** The title of the chapter holding the first unread surah of the revelation road; null when all are read. */
export function currentChapter(
  chapters: readonly ChapterSurahs[],
  read: Readonly<Record<number, string>>,
): string | null {
  return chapters.find((chapter) => chapter.surahs.some((surah) => !read[surah]))?.title ?? null;
}
