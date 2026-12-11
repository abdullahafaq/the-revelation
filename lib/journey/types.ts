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
  /** Whether its stop wears the book mark: the occasion of revelation is known (D-122). */
  knownStory: boolean;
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
  calligraphy: { src: string; alt: string; width: number; height: number };
  scene: TodayImage;
  /** The painting's key in content/images.json, which names its dim token (`--journey-dim-…`). */
  sceneKey: string;
  /** The Story part that tells this chapter (/story?part=n). */
  storyPart: number;
  /** Surah numbers in revelation order. */
  surahs: number[];
}

/** A stop on the juz road. */
export interface JourneyJuz {
  number: number;
  /** The juz's traditional name in QF's words (D-036), or null when it couldn't be fetched. */
  name: string | null;
  /** "Al-Baqarah 2:142 – Al-Baqarah 2:252", from QF's surah names. */
  range: string;
  /** Its first ayah, where "Read Juz n" opens the reader. */
  start: { surah: number; ayah: number };
}

/** A stretch of the juz road: juz j0 to j1 under one painting. */
export interface JourneyStretch {
  id: number;
  j0: number;
  j1: number;
  /** Juz numbers j0…j1. */
  juzs: number[];
  /** QF's names of the surah it opens in and the surah it closes in. */
  from: string;
  to: string;
  scene: TodayImage;
  sceneKey: string;
}

/** Everything the cached /journey page sends the browser: nothing per user or per day. */
export interface JourneyData {
  /** Index n - 1 is surah n. */
  surahs: JourneySurah[];
  chapters: JourneyChapter[];
  order: number[];
  juzs: JuzMeta[];
  /** Index n - 1 is juz n. */
  juzStops: JourneyJuz[];
  stretches: JourneyStretch[];
  /** Today's rule for the season, which decides whether the juz road counts Ramadan's nights. */
  countdownDays: number;
}

type Copy = typeof en;

/** The page's copy, sent to the client island once as templates. */
export interface JourneyCopy {
  journey: Copy['journey'];
  common: Copy['common'];
}
