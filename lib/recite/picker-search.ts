import { matchSurahs } from '@/lib/search/match';
import { parseQuery } from '@/lib/search/query';
import type { SearchChapter } from '@/lib/search/types';
import type { PractiseSurah } from './practise-types';

function toSearchChapter(s: PractiseSurah): SearchChapter {
  return {
    number: s.number,
    name: s.name,
    arabic: s.nameArabic,
    meaning: s.meaning,
    versesCount: s.versesCount,
    place: s.place,
  };
}

/**
 * The Practise picker's filter: the site search's own query parsing and surah matcher, so "18",
 * "surah 36", "36:5", "Al yaseen" and "the cave" find the same surahs, in the same order.
 */
export function searchPickerSurahs(
  surahs: readonly PractiseSurah[],
  query: string,
  aliases?: Readonly<Record<string, number>>,
): readonly PractiseSurah[] {
  const parsed = parseQuery(query);
  const byNumber = new Map(surahs.map((s) => [s.number, s]));
  const pick = (numbers: readonly number[]) =>
    numbers.flatMap((n) => {
      const s = byNumber.get(n);
      return s ? [s] : [];
    });

  switch (parsed.kind) {
    case 'empty':
      return surahs;
    case 'surah_number':
    case 'verse':
      return pick([parsed.surah]);
    case 'juz':
      return [];
    case 'named_verse':
    case 'text': {
      const text = parsed.kind === 'named_verse' ? parsed.nameQuery : parsed.raw;
      const chapters = surahs.map(toSearchChapter);
      return pick(matchSurahs(chapters, text, chapters.length, aliases).map((c) => c.number));
    }
  }
}
