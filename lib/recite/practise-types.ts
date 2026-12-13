import type { Passage } from './passage.ts';
import type { ReciteWaitItem } from './types.ts';

/** A surah as the Practise page lists it. */
export interface PractiseSurah {
  number: number;
  name: string;
  nameArabic: string;
  meaning: string;
  versesCount: number;
  place: 'makkah' | 'madinah';
  /** First and last mushaf page. */
  pages: readonly [number, number];
  /** The surah's own painting and one line, for the story card; null where it has no story to watch. */
  story: { line: string; image: string; focal: string | null } | null;
}

export interface PractiseData {
  surahs: readonly PractiseSurah[];
  /** The 30 juz by QF's ranges, with their traditional names from content/juz.json. */
  juzs: readonly { number: number; name: string; passage: Passage }[];
  quickSets: readonly { id: string; title: string; passage: Passage }[];
  testAyahs: number;
  testWordsShown: number;
  /** The reader's saved reciter is used unless the site hides it. */
  defaultReciterId: number;
  hiddenReciters: readonly number[];
  /** The site search's surah spellings, so both searches match alike. */
  surahAliases: Readonly<Record<string, number>>;
  waitItems: readonly ReciteWaitItem[];
  waitCopy: { kicker: string; ayahKicker: string; factKicker: string };
  /** Recite's strings with Practise's over them. */
  copy: Record<string, string>;
}
