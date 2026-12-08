import { z } from 'zod';

const chapterMeta = z.strictObject({
  number: z.int().min(1).max(114),
  versesCount: z.int().positive(),
  revelationPlace: z.enum(['makkah', 'madinah']),
  revelationOrder: z.int().min(1).max(114),
  bismillahPre: z.boolean(),
  pages: z.tuple([z.int().positive(), z.int().positive()]),
  juz: z.array(z.int().min(1).max(30)).min(1),
});

/**
 * lib/quran/meta.json, written by `pnpm qf:snapshot`: structural facts about each surah (ayah
 * count, place, order, pages, juz), no names and no text, so the one-week cache limit on QF
 * content doesn't apply (D-023). Names and text are always fetched live.
 */
export const quranMetaSchema = z.strictObject({
  source: z.string(),
  fetched: z.iso.date(),
  chapters: z
    .array(chapterMeta)
    .length(114)
    .refine((chapters) => chapters.every((c, i) => c.number === i + 1), 'chapters must be 1–114 in order'),
});

export type ChapterMeta = z.infer<typeof chapterMeta>;
export type QuranMeta = z.infer<typeof quranMetaSchema>;

/** Surah → number of ayahs, for bounds-checking verse keys (verseKeyProblem). */
export function ayahCounts(meta: QuranMeta): ReadonlyMap<number, number> {
  return new Map(meta.chapters.map((chapter) => [chapter.number, chapter.versesCount]));
}

/** Surah numbers in QF's order of revelation. */
export function qfRevelationOrder(meta: QuranMeta): number[] {
  return [...meta.chapters].sort((a, b) => a.revelationOrder - b.revelationOrder).map((c) => c.number);
}
