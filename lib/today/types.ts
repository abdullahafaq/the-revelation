import type en from '../../content/copy/en.json';
import type { TodayContent } from '../content/schemas.ts';
import type { JuzMeta } from '../quran/meta.ts';

type Copy = typeof en;

export interface TodayCopy {
  today: Copy['today'];
  common: Copy['common'];
}

export interface TodayImage {
  src: string;
  portrait: string | null;
  focal: string | null;
  base: string | null;
}

export interface TodaySurah {
  number: number;
  /** QF's names (fetched when the page renders, never stored, D-023). */
  name: string;
  nameArabic: string;
  meaning: string;
  ayahs: number;
  /** Our one-line story: the reading card's hook. */
  line: string;
  /** Whether the reader can open this surah's story sheet (its `behind` has paragraphs). */
  hasStory: boolean;
  chapter: number;
}

interface TodayStory {
  short: string;
  stage: string;
  year: string;
  happening: string;
  image: TodayImage;
}

/** Everything the cached /today page sends the browser: nothing per user or per day. */
export interface TodayData {
  content: Omit<TodayContent, 'feelings' | 'seasonScene'>;
  /** Index n - 1 is surah n. */
  surahs: TodaySurah[];
  juzs: JuzMeta[];
  revelationOrder: number[];
  chapters: { id: number; title: string; scene: TodayImage }[];
  /** The story-of-the-day surahs only. */
  stories: Record<number, TodayStory>;
  seasonImage: TodayImage;
  feelings: { slug: string; label: string; href: string }[];
  signIn: boolean;
}
