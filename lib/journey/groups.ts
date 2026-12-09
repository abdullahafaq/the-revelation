import type { GroupInput } from './layout-types.ts';

interface ChapterLike {
  id: number;
  title: string;
  short: string | null;
  years: string;
  surahs: readonly number[];
}

/** The revelation road's groups: one per chapter, its signpost showing the short title and first year. */
export function chapterGroups(chapters: readonly ChapterLike[]): GroupInput[] {
  return chapters.map((c) => ({
    id: c.id,
    items: c.surahs,
    signName: c.short ?? c.title,
    signYear: c.years.split('–')[0] ?? c.years,
  }));
}
