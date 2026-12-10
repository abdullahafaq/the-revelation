import type { Chapter, SearchContent, StoryPart } from '@/lib/content/schemas';

export interface SearchChapter {
  number: number;
  name: string;
  arabic: string;
  meaning: string;
  versesCount: number;
  place: 'makkah' | 'madinah';
}

export interface WordMatch {
  /** Canonical verse key, e.g. "2:255". */
  key: string;
  surah: number;
  ayah: number;
  /** Plain-text translation match (HTML already stripped on the server). */
  text: string;
}

export interface SearchResultItem {
  id: string;
  badge: string;
  title: string;
  sub: string;
  arabic: string;
  href: string;
  /** True when `sub` is Quran translation text and must wrap in full (DESIGN.md §1). */
  isQuranText?: boolean;
}

export interface SearchContext {
  lastSession: { surah: number; ayah: number } | null;
  ramadanNight: number | null;
}

export interface SearchStaticData {
  search: SearchContent;
  journeyChapters: readonly Pick<Chapter, 'id' | 'title' | 'years' | 'line' | 'storyPart'>[];
  storyParts: readonly Pick<StoryPart, 'part' | 'title' | 'years'>[];
  navLabels: Readonly<Record<string, string>>;
}

export type SearchCopy = Readonly<Record<string, string>> & {
  eraMakkan: string;
  eraMadani: string;
};
