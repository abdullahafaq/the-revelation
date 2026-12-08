import type { QuranIndexData } from './index-types.ts';

/** The break-ui fixtures for /styleguide/quran-index (dev only): real data, then the worst case. */
export const WORST_CASE_STATES = ['demo', 'worst', 'no-stories', 'one-chapter'] as const;
export type WorstCaseState = (typeof WORST_CASE_STATES)[number];

/**
 * Realistic worst values at the data boundary: a translation in a longer style, a fuller Arabic
 * name QF could send, juz names QF failed to return, long chapter lines.
 */
export function worstCaseIndex(data: QuranIndexData, state: WorstCaseState): QuranIndexData {
  if (state === 'demo') return data;
  if (state === 'no-stories') {
    return { ...data, surahs: data.surahs.map((s) => ({ ...s, chapter: null, hasStory: false })) };
  }
  if (state === 'one-chapter') {
    return { ...data, surahs: data.surahs.map((s) => ({ ...s, chapter: s.chapter === 1 ? 1 : null })) };
  }
  return {
    surahs: data.surahs.map((s, i) => {
      if (i === 0) return { ...s, meaning: 'The Opening of the Book, the Mother of the Quran' };
      if (i === 1) return { ...s, nameArabic: `سورة ${s.nameArabic}` };
      if (i === 2) return { ...s, name: "Al 'Imran (The Family of 'Imran)", hasStory: true };
      if (i === 3) return { ...s, meaning: 'Those Who Drive [the Clouds] Away' };
      return s;
    }),
    juzs: data.juzs.map((j) => (j.number <= 3 || j.number === 29 ? { ...j, name: null } : j)),
    chapters: data.chapters.map((c, i) =>
      i === 1
        ? {
            ...c,
            title: 'The years of the quiet call, before the public preaching began',
            line: `${c.line} ${c.line}`,
          }
        : c,
    ),
  };
}
