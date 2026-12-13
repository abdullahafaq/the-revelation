import 'server-only';
import { cache } from 'react';
import { copyGroup } from '../content/copy.ts';
import { getJuzNames } from '../content/juz.ts';
import { getPractiseContent } from '../content/practise.ts';
import { getSearchContent } from '../content/search.ts';
import { getSite } from '../content/site.ts';
import { getChapters } from '../qf/content.ts';
import { getJuzMeta } from '../quran/chapters.ts';
import { loadReciteWaitItems } from './load-wait-items.ts';
import { type Passage, parseAyahKey, passageBetween } from './passage.ts';
import type { PractiseData } from './practise-types.ts';

/** Everything /recite/practise needs before a passage is chosen. No Quran text: that comes by verse key. */
export const loadPractiseData = cache(async (): Promise<PractiseData> => {
  const [chapters, waitItems] = await Promise.all([getChapters(), loadReciteWaitItems()]);
  const counts = new Map(chapters.map((c) => [c.number, c.versesCount]));
  const between = (from: string, to: string): Passage => {
    const start = parseAyahKey(from);
    const end = parseAyahKey(to);
    return start && end ? passageBetween(start, end, (s) => counts.get(s)) : [];
  };
  const juzNames = new Map(getJuzNames().map((j) => [j.juz, j.transliteration]));
  const { quickSets, testAyahs, testWordsShown } = getPractiseContent();
  const { defaultReciterId, hiddenReciters } = getSite().quran;

  return {
    surahs: chapters.map((c) => ({
      number: c.number,
      name: c.nameSimple,
      nameArabic: c.nameArabic,
      meaning: c.nameTranslated,
      versesCount: c.versesCount,
      place: c.revelationPlace,
    })),
    juzs: getJuzMeta().map(({ number, ranges }) => ({
      number,
      name: juzNames.get(number) ?? '',
      passage: ranges.map((r) => ({ surah: r.surah, fromAyah: r.from, toAyah: r.to })),
    })),
    quickSets: quickSets.map(({ id, title, from, to }) => ({ id, title, passage: between(from, to) })),
    testAyahs,
    testWordsShown,
    defaultReciterId,
    hiddenReciters,
    surahAliases: getSearchContent().aliases,
    waitItems,
    waitCopy: copyGroup('reciteWait'),
    copy: { ...copyGroup('recite'), ...copyGroup('practise') },
  };
});
