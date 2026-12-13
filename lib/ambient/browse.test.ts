import { describe, expect, it } from 'vitest';
import { browseSurahs, surahFromSearch } from './browse.ts';
import type { AmbientSurah } from './types.ts';

const surah = (number: number, revealed: number, seconds: number | null, place: 'makkah' | 'madinah') =>
  ({
    number,
    revealed,
    seconds,
    versesCount: 7,
    place,
    name: `S${number}`,
    nameArabic: '',
    meaning: number === 2 ? 'The Cow' : 'Other',
    image: 0,
  }) satisfies AmbientSurah;
const list = [surah(1, 5, 46, 'makkah'), surah(2, 87, 7264, 'madinah'), surah(96, 1, null, 'makkah')];
const numbers = (options: Parameters<typeof browseSurahs>[1]) =>
  browseSurahs(list, options).map((s) => s.number);

describe('browseSurahs', () => {
  it('orders by mushaf or revelation', () => {
    expect(numbers({ query: '', filter: 'all', order: 'mushaf' })).toEqual([1, 2, 96]);
    expect(numbers({ query: '', filter: 'all', order: 'revelation' })).toEqual([96, 1, 2]);
  });

  it('filters by length and place, together with a search', () => {
    expect(numbers({ query: '', filter: 'brief', order: 'mushaf' })).toEqual([1]);
    expect(numbers({ query: '', filter: 'madinah', order: 'mushaf' })).toEqual([2]);
    expect(numbers({ query: 'cow', filter: 'all', order: 'mushaf' })).toEqual([2]);
    expect(numbers({ query: 'cow', filter: 'makkah', order: 'mushaf' })).toEqual([]);
  });
});

describe('surahFromSearch', () => {
  it('reads a surah from 1 to 114 and nothing else', () => {
    expect(surahFromSearch('?surah=67')).toBe(67);
    for (const bad of ['', '?surah=', '?surah=0', '?surah=115', '?surah=6.5', '?surah=x', '?other=1'])
      expect(surahFromSearch(bad)).toBeNull();
  });
});
