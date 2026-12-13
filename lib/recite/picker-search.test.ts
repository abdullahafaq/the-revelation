import { describe, expect, it } from 'vitest';
import { searchPickerSurahs } from './picker-search';
import type { PractiseSurah } from './practise-types.ts';

function surah(number: number, name: string, meaning: string): PractiseSurah {
  return {
    number,
    name,
    nameArabic: '',
    meaning,
    versesCount: 10,
    pages: [1, 1],
    story: null,
    place: 'makkah',
  };
}

const SURAHS = [
  surah(18, 'Al-Kahf', 'The Cave'),
  surah(36, 'Ya-Sin', 'Ya Sin'),
  surah(67, 'Al-Mulk', 'The Sovereignty'),
];
const numbers = (list: readonly PractiseSurah[]) => list.map((s) => s.number);

describe('searchPickerSurahs', () => {
  it('returns every surah for an empty query', () => {
    expect(numbers(searchPickerSurahs(SURAHS, '  '))).toEqual([18, 36, 67]);
  });

  it('reads numbers, verse keys and surah prefixes like the site search', () => {
    expect(numbers(searchPickerSurahs(SURAHS, '36'))).toEqual([36]);
    expect(numbers(searchPickerSurahs(SURAHS, 'surah 18'))).toEqual([18]);
    expect(numbers(searchPickerSurahs(SURAHS, '67:3'))).toEqual([67]);
  });

  it('matches transliteration variants, aliases and meanings', () => {
    expect(numbers(searchPickerSurahs(SURAHS, 'Al yaseen', { yaseen: 36 }))).toEqual([36]);
    expect(numbers(searchPickerSurahs(SURAHS, 'kahf'))).toEqual([18]);
    expect(numbers(searchPickerSurahs(SURAHS, 'the cave'))).toEqual([18]);
    expect(numbers(searchPickerSurahs(SURAHS, 'zzzzzz'))).toEqual([]);
  });
});
