import type en from '../../content/copy/en.json';

type Copy = typeof en;

// The Quran index's data contract: the server loader (lib/quran/load-index.ts) produces
// QuranIndexData, the pure view logic (lib/quran/index-view.ts) turns it into what /quran draws.

export type QuranOrder = 'mushaf' | 'juz' | 'revelation';

export interface IndexSurah {
  number: number;
  /** QF nameSimple, e.g. "Al-Fatihah". */
  name: string;
  /** QF name_arabic. */
  nameArabic: string;
  /** QF translated name, e.g. "The Opener". */
  meaning: string;
  /** From lib/quran/meta.json. */
  versesCount: number;
  place: 'makkah' | 'madinah';
  /** 1-based position in content/revelation-order.json. */
  revealed: number;
  /** Journey chapter id from content/surahs/NNN.json; null while the story file is unwritten. */
  chapter: number | null;
  /** The surah has the full story (its `behind` list is not empty). */
  hasStory: boolean;
}

export interface JuzRange {
  surah: number;
  from: number;
  to: number;
}

export interface IndexJuz {
  number: number;
  /** In mushaf order, from lib/quran/meta.json. */
  ranges: JuzRange[];
  /** The traditional name as QF's text_qpc_hafs words (content/juz.json says which); null if QF failed. */
  name: string | null;
  /** From content/juz.json, e.g. "Sayaqul". */
  transliteration: string;
}

/** A Journey chapter (content/journey/chapters.json), as the revelation view's group heading. */
export interface IndexChapter {
  id: number;
  title: string;
  years: string;
  line: string;
  /** Drawn decoratively (alt=""): the heading's text says the same. */
  image: { src: string; width: number; height: number };
}

export interface QuranIndexData {
  /** Mushaf order, 1–114. */
  surahs: IndexSurah[];
  /** 1–30. */
  juzs: IndexJuz[];
  /** In journey order. */
  chapters: IndexChapter[];
}

/** The copy groups /quran sends to the client as templates. */
export interface QuranIndexCopy {
  quran: Copy['quran'];
  empty: Copy['empty'];
}
