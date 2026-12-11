import 'server-only';
import { cache } from 'react';
import { getVerse } from '../qf/content.ts';
import { getChapterMeta } from '../quran/chapters.ts';
import { loadReciteData } from './load-recite-data.ts';
import type { RecitePageData } from './types.ts';

/** Standard 15-line Madani mushaf start page for each of the 30 juz. */
const JUZ_START_PAGES: readonly number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442,
  462, 482, 502, 522, 542, 562, 582,
];

export interface MushafShellData extends RecitePageData {
  /** Starting page (1..604) for each surah, indexed by surah number. */
  surahStartPages: Record<number, number>;
  /** QF's verbatim 1:1 text for Bismillah lines (CLAUDE.md rule 2). */
  bismillahText: string;
  juzStartPages: readonly number[];
}

export const loadMushafData = cache(async (): Promise<MushafShellData> => {
  const [base, bismillah] = await Promise.all([loadReciteData(), getVerse('1:1')]);
  const surahStartPages: Record<number, number> = {};
  for (const ch of getChapterMeta()) {
    surahStartPages[ch.number] = ch.pages[0];
  }
  return {
    ...base,
    surahStartPages,
    bismillahText: bismillah.text,
    juzStartPages: JUZ_START_PAGES,
  };
});
