import type { StoryAyah } from '../story/types.ts';

export interface TheyAskVerseItem {
  /** Verse key, e.g. "2:189". */
  key: string;
  surah: number;
  ayahNumber: number;
  surahName: string;
  place: 'makkah' | 'madinah';
  /** Null if QF failed to provide this verse, so the card can still render with a quiet "Try again". */
  ayah: StoryAyah | null;
}

export interface TheyAskCardData {
  id: string;
  topic: string;
  question: string;
  asker: string;
  context: string;
  source: string;
  note: string | null;
  /** Primary surah (from the first verse), used for card metadata and deep links. */
  surah: number;
  surahName: string;
  firstAyah: number;
  place: 'makkah' | 'madinah';
  verses: TheyAskVerseItem[];
}

export interface TheyAskData {
  questions: TheyAskCardData[];
}

export interface TheyAskCopy {
  theyAsk: Readonly<Record<string, string>>;
  surah: { playerError: string };
  story: { playAria: string };
  defaultTranslationName: string;
}
