import type { Verse } from '../qf/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';

/** QF's page size for a surah's verses (lib/qf/content.ts), which decides which pages a range needs. */
const VERSES_PER_PAGE = 50;

export interface VersePage {
  surah: number;
  page: number;
}

/** A page's identity, for a map. */
export const pageId = ({ surah, page }: VersePage): string => `${surah}:${page}`;

/** The pages of QF's verses that cover every key, each once: duas that share a page share one call. */
export function pagesFor(keys: readonly string[]): VersePage[] {
  const pages = new Map<string, VersePage>();
  for (const key of keys) {
    const range = parseVerseKey(key);
    if (!range) continue;
    for (
      let page = Math.ceil(range.from / VERSES_PER_PAGE);
      page <= Math.ceil(range.to / VERSES_PER_PAGE);
      page++
    ) {
      const needed = { surah: range.surah, page };
      pages.set(pageId(needed), needed);
    }
  }
  return [...pages.values()];
}

/**
 * The ayahs of a range, cut from the loaded pages, or null when a page is missing or an ayah is
 * absent from it (a QF fault the loader must not cache around).
 */
export function cutRange(key: string, pages: ReadonlyMap<string, readonly Verse[]>): Verse[] | null {
  const range = parseVerseKey(key);
  if (!range) return null;
  const verses: Verse[] = [];
  for (
    let page = Math.ceil(range.from / VERSES_PER_PAGE);
    page <= Math.ceil(range.to / VERSES_PER_PAGE);
    page++
  ) {
    const loaded = pages.get(pageId({ surah: range.surah, page }));
    if (!loaded) return null;
    verses.push(...loaded.filter((verse) => verse.number >= range.from && verse.number <= range.to));
  }
  return verses.length === range.to - range.from + 1 ? verses : null;
}
