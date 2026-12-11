// Our own shapes for Quran Foundation data. The rest of the app sees only these, never raw QF
// responses. Text fields are plain text: any HTML QF sends is stripped in lib/qf.

import type { TranslationSegment } from '../text/html-to-text.ts';

export interface Chapter {
  number: number;
  nameSimple: string;
  nameArabic: string;
  nameTranslated: string;
  versesCount: number;
  revelationPlace: 'makkah' | 'madinah';
  revelationOrder: number;
  bismillahPre: boolean;
  /** First and last mushaf page. */
  pages: [number, number];
}

export interface ChapterInfo {
  chapter: number;
  short: string | null;
  source: string | null;
  paragraphs: string[];
}

interface Word {
  position: number;
  /** QPC Hafs script (QF `text_qpc_hafs`), the field paired with the UthmanicHafs font. */
  text: string;
  translation: string | null;
  transliteration: string | null;
  /** Absolute URL of the word's recitation, when QF has one. */
  audioUrl: string | null;
}

export interface Verse {
  key: string;
  number: number;
  /** The kept words joined by a space, in the same script as the display. */
  text: string;
  /** Words only; the ayah-end marker is left out (the reader draws its own). */
  words: Word[];
  /** Plain text, footnote markers removed. Empty when no translation was asked for. */
  translation: string;
  /** Structured translation segments when QF sent inline footnote markers (D-140). */
  translationSegments?: TranslationSegment[] | undefined;
  page: number;
  juz: number;
  hizb: number;
  sajdah: boolean;
}

export interface VersePage {
  verses: Verse[];
  /** The next page to ask for, or null on the last one. */
  nextPage: number | null;
  totalVerses: number;
}

/** One translation of one verse page: plain text by verse key, footnote markers removed. */
export interface TranslationPage {
  translationId: number;
  texts: Record<string, string>;
}

export interface Tafsir {
  resourceName: string;
  /** Every verse this passage covers: Ibn Kathir often explains a few ayahs together. */
  verseKeys: string[];
  paragraphs: string[];
}

export interface Translation {
  id: number;
  name: string;
  author: string | null;
  language: string;
}

export interface Reciter {
  /** A chapter-reciter id, for getChapterAudio. */
  id: number;
  name: string;
  style: string | null;
}

interface WordTiming {
  position: number;
  fromMs: number;
  toMs: number;
}

interface VerseTiming {
  key: string;
  fromMs: number;
  toMs: number;
  words: WordTiming[];
}

export interface ChapterAudio {
  url: string;
  durationMs: number;
  verses: VerseTiming[];
  /** True when every verse has word timings, so the reader can highlight word by word. */
  hasWordTimings: boolean;
  /**
   * False when the timings end well past the file (more than 1.5 s): they were made for another
   * cut of the recording, so any highlight from them would lag or lead the voice.
   */
  timingsMatchFile: boolean;
}

export interface SearchResult {
  /** A verse key (`68:4`) or a surah number (`36`), depending on `type`. */
  key: string;
  type: string;
  /** Plain text of the match (translation or name), highlight markup removed. */
  text: string | null;
  arabic: string | null;
  /** True when QF matched a transliteration rather than Arabic or translation text. */
  isTransliteration?: boolean;
}

export interface Juz {
  number: number;
  ranges: { surah: number; from: number; to: number }[];
}

export type ReflectKind = 'lessons' | 'reflections';

export interface ReflectPost {
  /** QuranReflect post id, digits only. */
  id: string;
  /** The author's public name; null when QF gives none (the UI shows a fallback). */
  author: string | null;
  /** Plain-text paragraphs of the excerpt (never HTML). */
  paragraphs: string[];
  /** True when the excerpt was cut short of the full post. */
  truncated: boolean;
  /** https://quranreflect.com/posts/{id}, built by us, never taken from the API. */
  url: string;
}

export interface ReflectFeed {
  posts: ReflectPost[];
  /** The verse's page on QuranReflect, built by us. */
  moreUrl: string;
}
