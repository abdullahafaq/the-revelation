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

const juzMeta = z.strictObject({
  number: z.int().min(1).max(30),
  ranges: z
    .array(
      z.strictObject({ surah: z.int().min(1).max(114), from: z.int().positive(), to: z.int().positive() }),
    )
    .min(1),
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
  juzs: z
    .array(juzMeta)
    .length(30)
    .refine((juzs) => juzs.every((j, i) => j.number === i + 1), 'juzs must be 1–30 in order'),
});

export type ChapterMeta = z.infer<typeof chapterMeta>;
export type JuzMeta = z.infer<typeof juzMeta>;
export type QuranMeta = z.infer<typeof quranMetaSchema>;

/** Surah → number of ayahs, for bounds-checking verse keys (verseKeyProblem). */
export function ayahCounts(meta: QuranMeta): ReadonlyMap<number, number> {
  return new Map(meta.chapters.map((chapter) => [chapter.number, chapter.versesCount]));
}

/** Juz → the surahs it touches, in order (its ranges' surahs). */
export function juzSurahs(meta: QuranMeta): ReadonlyMap<number, readonly number[]> {
  return new Map(meta.juzs.map((juz) => [juz.number, juz.ranges.map((r) => r.surah)]));
}

/** Surah numbers in QF's order of revelation. */
export function qfRevelationOrder(meta: QuranMeta): number[] {
  return [...meta.chapters].sort((a, b) => a.revelationOrder - b.revelationOrder).map((c) => c.number);
}

/**
 * Describes the first way the juz ranges, taken in order, fail to cover every ayah of every surah
 * exactly once (a gap, an overlap or a stray ayah), or null when they tile the Quran.
 */
export function juzCoverageProblem(meta: QuranMeta): string | null {
  const counts = ayahCounts(meta);
  let surah = 1;
  let next = 1;
  for (const juz of meta.juzs) {
    for (const range of juz.ranges) {
      if (range.surah !== surah || range.from !== next) {
        return `juz ${juz.number}: expected ${surah}:${next}, got ${range.surah}:${range.from}`;
      }
      const last = counts.get(surah) ?? 0;
      if (range.to < range.from || range.to > last)
        return `juz ${juz.number}: ${surah}:${range.to} is out of range`;
      next = range.to + 1;
      if (next > last) {
        surah++;
        next = 1;
      }
    }
  }
  return surah === meta.chapters.length + 1 ? null : `juz ranges stop before ${surah}:${next}`;
}
