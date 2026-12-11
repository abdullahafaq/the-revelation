import type { ReaderImage } from '@/lib/reader/types';

export type ReciteMode = 'find' | 'practise';
export type VisibilityMode = 'hide' | 'first' | 'show';

export type ReciteErrorKind =
  | 'mic-denied'
  | 'mic-unavailable'
  | 'insecure-context'
  | 'download-failed'
  | 'integrity-failed'
  | 'unsupported';

export interface WordPosition {
  surah: number;
  ayah: number;
  word: number;
}

export interface Hypothesis {
  surah: number;
  ayah: number;
  word: number;
  confidence: number;
}

export interface ConfirmedSlip {
  id: string;
  errorClass: string;
  location: WordPosition;
}

export interface ReciteSurahMeta {
  number: number;
  name: string;
  nameArabic: string;
  meaning: string;
  versesCount: number;
  place: 'makkah' | 'madinah';
  revealed: number;
  ordinal: string;
  year: string | null;
  stage: string | null;
  line: string | null;
  behindFirst: string | null;
  image: ReaderImage;
}

export interface RecitePageData {
  surahs: ReciteSurahMeta[];
  defaultScene: ReaderImage;
  practiseScene: ReaderImage;
  mushafScene: ReaderImage;
  copy: Record<string, string>;
  /** Ayahs and facts shown while the listener downloads. */
  waitItems: ReciteWaitItem[];
  waitCopy: { kicker: string; ayahKicker: string; factKicker: string };
}

export interface PracticePassage {
  surah: number;
  fromAyah: number;
  toAyah: number;
}

export interface ReviewVerseDetail {
  ayah: number;
  errorClass: string;
}

export interface PracticeSummary {
  surah: number;
  fromAyah: number;
  toAyah: number;
  totalAyahs: number;
  recitedCount: number;
  cleanCount: number;
  reviewAyahs: number[];
  reviewDetails: ReviewVerseDetail[];
  elapsedSeconds: number;
  furthestAyah: number;
  cleanRun: boolean;
  slipRange: PracticePassage | null;
}

/** One card in the rotation shown while the listener downloads. */
export type ReciteWaitItem =
  | { kind: 'ayah'; key: string; arabic: string; translation: string }
  | { kind: 'fact'; text: string };
