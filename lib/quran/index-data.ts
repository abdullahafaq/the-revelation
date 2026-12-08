import type { Chapter as JourneyChapter, JuzName } from '../content/schemas.ts';
import type { Chapter } from '../qf/types.ts';
import type { IndexChapter, IndexJuz, IndexSurah } from './index-types.ts';
import type { ChapterMeta, JuzMeta } from './meta.ts';

/** QF's text_qpc_hafs puts the hizb sign (U+06DE) inside the first word of a hizb; it isn't part of a name. */
const HIZB_SIGN = /\u06DE/g;

/** The words a juz is named by, joined by a space; null if the verse lacks any of them. */
export function juzNameFromWords(
  words: readonly { position: number; text: string }[],
  from: JuzName,
): string | null {
  const count = from.words ?? 1;
  const picked = Array.from({ length: count }, (_, i) => words.find((w) => w.position === from.word + i));
  const texts = picked.map((w) => w?.text.replace(HIZB_SIGN, '').trim());
  return texts.every((t): t is string => typeof t === 'string' && t.length > 0) ? texts.join(' ') : null;
}

export interface SurahInputs {
  qf: readonly Pick<Chapter, 'number' | 'nameSimple' | 'nameArabic' | 'nameTranslated'>[];
  meta: readonly ChapterMeta[];
  revelationOrder: readonly number[];
  /** Journey chapter id per surah; a surah with no story file is absent. */
  chapterOf: ReadonlyMap<number, number>;
  withStory: ReadonlySet<number>;
}

export function mergeSurahs({ qf, meta, revelationOrder, chapterOf, withStory }: SurahInputs): IndexSurah[] {
  const names = new Map(qf.map((c) => [c.number, c]));
  const revealed = new Map(revelationOrder.map((n, i) => [n, i + 1]));
  return meta.map((m) => {
    const name = names.get(m.number);
    if (!name) throw new Error(`QF returned no chapter ${m.number}`);
    return {
      number: m.number,
      name: name.nameSimple,
      nameArabic: name.nameArabic,
      meaning: name.nameTranslated,
      versesCount: m.versesCount,
      place: m.revelationPlace,
      revealed: revealed.get(m.number) ?? 0,
      chapter: chapterOf.get(m.number) ?? null,
      hasStory: withStory.has(m.number),
    };
  });
}

export function mergeJuzs(
  juzs: readonly JuzMeta[],
  names: readonly JuzName[],
  resolved: ReadonlyMap<number, string | null>,
): IndexJuz[] {
  const byJuz = new Map(names.map((n) => [n.juz, n]));
  return juzs.map((juz) => ({
    number: juz.number,
    ranges: juz.ranges.map((r) => ({ surah: r.surah, from: r.from, to: r.to })),
    name: resolved.get(juz.number) ?? null,
    transliteration: byJuz.get(juz.number)?.transliteration ?? '',
  }));
}

export function toIndexChapter(
  chapter: Pick<JourneyChapter, 'id' | 'title' | 'years' | 'line'>,
  image: IndexChapter['image'],
): IndexChapter {
  return { id: chapter.id, title: chapter.title, years: chapter.years, line: chapter.line, image };
}
