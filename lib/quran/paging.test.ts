import { describe, expect, it } from 'vitest';
import type { Verse } from '../qf/types.ts';
import { groupByMushafPage, pageOfAyah, pagesFor, pagesToLoad } from './paging.ts';

const verse = (number: number, page: number): Verse => ({
  key: `2:${number}`,
  number,
  text: '',
  words: [],
  translation: '',
  page,
  juz: 1,
  hizb: 1,
  sajdah: false,
});

describe('verse paging', () => {
  it('puts 50 ayahs on a page', () => {
    expect(pageOfAyah(1)).toBe(1);
    expect(pageOfAyah(50)).toBe(1);
    expect(pageOfAyah(51)).toBe(2);
  });

  it('counts the pages a surah needs', () => {
    expect(pagesFor(286)).toBe(6);
    expect(pagesFor(50)).toBe(1);
    expect(pagesFor(51)).toBe(2);
  });
});

describe('groupByMushafPage', () => {
  it('keeps order and splits where the page changes', () => {
    const groups = groupByMushafPage([verse(1, 1), verse(2, 1), verse(3, 2), verse(4, 2), verse(5, 3)]);
    expect(groups.map((g) => g.page)).toEqual([1, 2, 3]);
    expect(groups.map((g) => g.verses.map((v) => v.number))).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('returns nothing for no verses', () => {
    expect(groupByMushafPage([])).toEqual([]);
  });
});

describe('pagesToLoad', () => {
  it('lists every missing page up to the one the ayah is on', () => {
    expect(pagesToLoad(50, 120)).toEqual([2, 3]);
    expect(pagesToLoad(50, 51)).toEqual([2]);
  });

  it('is empty when the ayah is already loaded', () => {
    expect(pagesToLoad(100, 7)).toEqual([]);
    expect(pagesToLoad(100, 100)).toEqual([]);
  });
});
