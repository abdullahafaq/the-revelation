import type en from '../../content/copy/en.json';
import type { JuzMeta } from '../quran/meta.ts';
import type { TodayImage } from '../today/types.ts';

export interface JourneySurah {
  number: number;
  /** QF's names (fetched when the page renders, never stored, D-023). */
  name: string;
  nameArabic: string;
  meaning: string;
  ayahs: number;
  minutes: number;
  /** 1-based position in revelation order. */
  ordinal: number;
  chapter: number;
  line: string;
  lineDraft: boolean;
  /** Whether the reader can open this surah's story sheet (its `behind` has paragraphs). */
  hasStory: boolean;
}

export interface JourneyChapter {
  id: number;
  title: string;
  short: string | null;
  years: string;
  start: number;
  end: number;
  line: string;
  draft: boolean;
  calligraphy: { src: string; alt: string };
  scene: TodayImage;
  /** The painting's key in content/images.json, which names its dim token (`--journey-dim-…`). */
  sceneKey: string;
  /** Surah numbers in revelation order. */
  surahs: number[];
}

/** Everything the cached /journey page sends the browser: nothing per user or per day. */
export interface JourneyData {
  /** Index n - 1 is surah n. */
  surahs: JourneySurah[];
  chapters: JourneyChapter[];
  order: number[];
  juzs: JuzMeta[];
}

type Copy = typeof en;

/** The page's copy, sent to the client island once as templates. */
export interface JourneyCopy {
  journey: Copy['journey'];
  common: Copy['common'];
}
