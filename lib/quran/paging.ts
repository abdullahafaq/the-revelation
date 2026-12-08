import type { Verse } from '../qf/types.ts';

const AYAHS_PER_PAGE = 50;

/** The 1-based page a verse falls on when a surah is loaded 50 ayahs at a time. */
export function pageOfAyah(ayah: number): number {
  return Math.ceil(ayah / AYAHS_PER_PAGE);
}

export function pagesFor(versesCount: number): number {
  return Math.ceil(versesCount / AYAHS_PER_PAGE);
}

/**
 * The verse pages still missing before `ayah` can be shown, given that pages are loaded in order
 * and the reader has everything through `loadedThrough`.
 */
export function pagesToLoad(loadedThrough: number, ayah: number): number[] {
  const from = pageOfAyah(loadedThrough) + 1;
  const to = pageOfAyah(ayah);
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}

/** Consecutive verses sharing a mushaf page, in the order given. */
export function groupByMushafPage(verses: Verse[]): { page: number; verses: Verse[] }[] {
  const groups: { page: number; verses: Verse[] }[] = [];
  for (const verse of verses) {
    const last = groups.at(-1);
    if (last && last.page === verse.page) last.verses.push(verse);
    else groups.push({ page: verse.page, verses: [verse] });
  }
  return groups;
}
